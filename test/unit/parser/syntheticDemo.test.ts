import { describe, expect, it } from "vitest";
import { DemoParser } from "../../../src/browser.js";
import type { ParserEventMap } from "../../../src/browser.js";
import type { Entity } from "../../../src/entities/Entity.js";
import {
  CSVCMsgEncryptedData,
  CSVCMsgPrint,
  CSVCMsgUserMessage,
  SVCMessages,
} from "../../../src/generated/netmessages.js";
import {
  CCSUsrMsgHintText,
  ECstrike15UserMessages,
} from "../../../src/generated/cstrike15_usermessages.js";
import { encodeEncryptionKey } from "../../../src/crypto/encryptedMessages.js";
import {
  DemoWriter,
  createStringTable,
  frameMessages,
  intProp,
  netTick,
  playerInfo,
  serverInfo,
  writeSnapshot,
} from "../_helpers/DemoWriter.js";
import type { Message, TestClass } from "../_helpers/DemoWriter.js";
import { encryptMessages } from "../_helpers/encrypt.js";

const CLASSES: readonly TestClass[] = [
  {
    name: "CThing",
    table: "DT_Thing",
    props: [intProp("m_iA"), intProp("m_iB"), intProp("m_big", 32)],
  },
  { name: "COther", table: "DT_Other", props: [intProp("m_iC")] },
];
const THING = 0;
const OTHER = 1;
const A = 0;
const B = 1;
const BIG = 2;

const print = (text: string): Message => [
  SVCMessages.svc_Print,
  CSVCMsgPrint.encode({ text }).finish(),
];
const userMessage = (msgType: number, msgData: Uint8Array): Message => [
  SVCMessages.svc_UserMessage,
  CSVCMsgUserMessage.encode({ msgType, msgData }).finish(),
];
const hint = (text: string): Message =>
  userMessage(ECstrike15UserMessages.CS_UM_HintText, CCSUsrMsgHintText.encode({ text }).finish());

function begin(info = {}, baselines: [string, Uint8Array][] = []): DemoWriter {
  const demo = new DemoWriter(CLASSES);
  demo.packet(0, serverInfo(info), createStringTable("instancebaseline", baselines));
  return demo.dataTables();
}

const values = (entity: Entity): unknown[] => [...entity.entries()].map(([, value]) => value);

function logEntities(parser: DemoParser): unknown[][] {
  const log: unknown[][] = [];
  const identity = (e: Entity): unknown[] => [parser.currentTick, e.id, e.serialNumber];
  parser.on("entityCreated", (e) => log.push(["create", ...identity(e), ...values(e)]));
  parser.on("entityUpdated", (e) => log.push(["update", ...identity(e), ...values(e)]));
  parser.on("entityDeleted", (e) => log.push(["delete", ...identity(e), ...values(e)]));
  parser.on("entityDecodeError", (error) => log.push(["error", String(error)]));
  return log;
}

describe("entities", () => {
  it("keep their identity and values when they come back into view", () => {
    const demo = begin();
    const enter = { classId: THING, serial: 7 };
    demo.packet(1, demo.entities([{ id: 3, enter, props: { [A]: 1, [B]: 2 } }]));
    demo.packet(2, demo.entities([{ id: 3, leave: "pvs" }]));
    demo.packet(3, demo.entities([{ id: 3, enter, props: { [B]: 5 } }]));
    demo.packet(
      4,
      demo.entities([{ id: 3, enter: { classId: THING, serial: 8 }, props: { [A]: 9 } }]),
    );
    demo.packet(
      5,
      demo.entities([{ id: 3, enter: { classId: OTHER, serial: 8 }, props: { 0: 4 } }]),
    );
    demo.packet(6, demo.entities([{ id: 3, leave: "delete" }]));
    const parser = new DemoParser(demo.stop(6).toUint8Array());
    const log = logEntities(parser);
    let first: Entity | undefined;
    parser.on("entityCreated", (e) => (first ??= e));
    parser.on("tickEnd", (tick) => {
      if (tick === 2) expect(first!.state).toBe("dormant");
      if (tick === 3) expect(parser.entities.get(3)).toBe(first);
    });
    parser.parseAll();
    expect(log).toEqual([
      ["create", 1, 3, 7, 1, 2],
      ["update", 3, 3, 7, 1, 5],
      ["delete", 4, 3, 7, 1, 5],
      ["create", 4, 3, 8, 9],
      ["delete", 5, 3, 8, 9],
      ["create", 5, 3, 8, 4],
      ["delete", 6, 3, 8, 4],
    ]);
  });

  it("start from the class baseline, or from the entity's own one", () => {
    const writer = new DemoWriter(CLASSES);
    const demo = begin({}, [["0", writer.baseline(THING, { [A]: 10, [B]: 20 })]]);
    const enter = { classId: THING, serial: 1 };
    // Remembers the entity's values in the other baseline set, number 1.
    demo.packet(1, demo.entities([{ id: 5, enter, props: { [A]: 11 } }], { updateBaseline: true }));
    demo.packet(2, demo.entities([{ id: 5, leave: "delete" }]));
    demo.packet(3, demo.entities([{ id: 5, enter, props: { [B]: 21 } }], { baseline: 1 }));
    demo.packet(4, demo.entities([{ id: 5, leave: "delete" }]));
    demo.packet(5, demo.entities([{ id: 5, enter, props: { [B]: 22 } }], { baseline: 0 }));
    const parser = new DemoParser(demo.stop(5).toUint8Array());
    const log = logEntities(parser);
    parser.parseAll();
    expect(log.filter(([event]) => event === "create")).toEqual([
      ["create", 1, 5, 1, 11, 20],
      ["create", 3, 5, 1, 11, 21],
      ["create", 5, 5, 1, 10, 22],
    ]);
  });

  it("disappear when a full update does not mention them", () => {
    const demo = begin();
    const enter = { classId: THING, serial: 1 };
    demo.packet(
      1,
      demo.entities([
        { id: 1, enter, props: { [A]: 1 } },
        { id: 2, enter, props: { [A]: 2 } },
        { id: 40, enter, props: { [A]: 3 } },
      ]),
    );
    demo.packet(2, demo.entities([{ id: 2, enter, props: { [A]: 6 } }], { isDelta: false }));
    demo.packet(3, demo.entities([], { deletions: [2] }));
    const parser = new DemoParser(demo.stop(3).toUint8Array());
    const log = logEntities(parser);
    parser.parseAll();
    expect(log.slice(3).sort()).toEqual([
      ["delete", 2, 1, 1, 1],
      ["delete", 2, 40, 1, 3],
      ["delete", 3, 2, 1, 6],
      ["update", 2, 2, 1, 6],
    ]);
  });

  it("report changed props with their old values", () => {
    const demo = begin();
    const enter = { classId: THING, serial: 1 };
    demo.packet(1, demo.entities([{ id: 1, enter, props: { [A]: 1, [BIG]: 0xffffffff } }]));
    demo.packet(2, demo.entities([{ id: 1, update: true, props: { [A]: 1, [B]: 3 } }]));
    demo.packet(3, demo.entities([{ id: 1, update: true, props: { [B]: 3 } }]));
    demo.packet(4, demo.entities([{ id: 1, update: true, props: { [B]: 4, [BIG]: 7 } }]));
    const parser = new DemoParser(demo.stop(4).toUint8Array());
    const changes: unknown[] = [];
    parser.on("entityPropsChanged", (e) => {
      for (const c of e.changes) changes.push([e.tick, c.table, c.name, c.oldValue, c.newValue]);
    });
    parser.parseAll();
    expect(changes).toEqual([
      [2, "DT_Thing", "m_iB", undefined, 3],
      [4, "DT_Thing", "m_iB", 3, 4],
      [4, "DT_Thing", "m_big", 0xffffffff, 7],
    ]);
  });

  it("have a handle that finds them", () => {
    const demo = begin();
    demo.packet(1, demo.entities([{ id: 9, enter: { classId: OTHER, serial: 1000 }, props: {} }]));
    const parser = new DemoParser(demo.stop(1).toUint8Array());
    parser.parseAll();
    const entity = parser.entities.get(9)!;
    expect(entity.handle).toBe((1000 << 11) | 9);
    expect(parser.entityByHandle(entity.handle)).toBe(entity);
  });
});

describe("string table snapshots", () => {
  const writer = new DemoWriter(CLASSES);
  const snapshot = writeSnapshot([
    { name: "instancebaseline", entries: [["0", writer.baseline(THING, { [A]: 77 })]] },
    {
      name: "userinfo",
      entries: [["0", playerInfo({ name: "Ann", userId: 4, steamId64: 76561198000000001n })]],
      clientEntries: [["1", playerInfo({ name: "not in the table", userId: 9 })]],
    },
  ]);

  it("bring the baselines and players of demos that start mid-match", () => {
    const demo = begin();
    demo.packet(0, createStringTable("userinfo", []));
    demo.stringTables(0, snapshot);
    demo.packet(1, demo.entities([{ id: 1, enter: { classId: THING, serial: 1 }, props: {} }]));
    const parser = new DemoParser(demo.stop(1).toUint8Array());
    const baselines: unknown[] = [];
    parser.on("baselineUpdated", ({ serverClass, values: v }) =>
      baselines.push([serverClass.className, [...v]]),
    );
    parser.parseAll();
    expect(baselines).toEqual([["CThing", [[A, 77]]]]);
    expect(parser.entities.get(1)!.prop(A)).toBe(77);
    const userinfo = parser.stringTables!.getByName("userinfo")!;
    expect(userinfo.size).toBe(1);
    expect(parser.userInfoIndex.userIdForAccountId(39734273)).toBe(4);
    expect(parser.userInfoIndex.infoForUserId(4)).toMatchObject({
      name: "Ann",
      friendsId: 39734273,
      isHltv: false,
      isFakePlayer: false,
    });
  });
});

describe("messages", () => {
  it("arrive decoded as netMessage and userMessage", () => {
    const demo = begin();
    demo.packet(1, print("hello"), hint("press E"), userMessage(9999, Uint8Array.of(1)));
    demo.packet(2, userMessage(ECstrike15UserMessages.CS_UM_HintText, Uint8Array.of(10, 200)));
    demo.packet(3, print("after"));
    const parser = new DemoParser(demo.stop(3).toUint8Array());
    const log: unknown[] = [];
    const errors: string[] = [];
    parser.on("netMessage", (e) => {
      if (e.name === "svc_Print") log.push([e.tick, e.message.text]);
    });
    parser.on("userMessage", (e) => {
      log.push([e.tick, e.name, e.name === "HintText" ? e.message.text : e.message]);
    });
    parser.on("parserError", (e) => errors.push(e.kind));
    parser.parseAll();
    expect(log).toEqual([
      [1, "hello"],
      [1, "HintText", "press E"],
      [1, undefined, undefined],
      [2, undefined, undefined],
      [3, "after"],
    ]);
    expect(errors).toEqual(["corrupt-protobuf"]);
  });

  const key = encodeEncryptionKey(561318910229987923n);
  const encrypted = (keyType: number): Message => [
    SVCMessages.svc_EncryptedData,
    CSVCMsgEncryptedData.encode({
      encrypted: encryptMessages(frameMessages([hint("gg"), print("secret")]), key),
      keyType,
    }).finish(),
  ];

  function read(demo: DemoWriter, withKey: Uint8Array | undefined): unknown[] {
    const parser = new DemoParser(demo.toUint8Array());
    parser.setEncryptionKey(withKey);
    const log: unknown[] = [];
    parser.on("userMessage", (e) => log.push(e.name));
    parser.on("netMessage", (e) => e.name === "svc_Print" && log.push(e.message.text));
    parser.on("parserError", (e) => log.push(`error ${e.message}: ${String(e.cause)}`));
    parser.parseAll();
    return log;
  }

  it("are decrypted with the key of the match", () => {
    const demo = begin().packet(1, encrypted(2), print("next")).stop(1);
    // The packet's own messages, then what the encrypted one contains.
    expect(read(demo, key).sort()).toEqual(["HintText", "next", "secret"]);
    expect(read(demo, undefined)).toEqual(["next"]);
  });

  it("stay encrypted when the key does not fit", () => {
    const demo = begin().packet(1, encrypted(2), encrypted(1), print("next")).stop(1);
    const log = read(demo, encodeEncryptionKey(1n));
    expect(log).toHaveLength(2);
    expect(log.sort()[0]).toContain("does not decrypt");
    expect(() => new DemoParser().setEncryptionKey(new Uint8Array(3))).toThrow(RangeError);
  });
});

describe("the recording player", () => {
  it.each([
    ["a player", { isHltv: false, playerSlot: 2 }, 3],
    ["GOTV", { isHltv: true, playerSlot: 2 }, undefined],
  ])("of a demo by %s", (_, info, slot) => {
    const parser = new DemoParser(begin(info).stop(1).toUint8Array());
    expect(parser.recordingPlayerSlot).toBeUndefined();
    parser.parseAll();
    expect(parser.recordingPlayerSlot).toBe(slot);
  });

  it("sends commands", () => {
    const demo = begin({ isHltv: false });
    demo.userCommand(5, 100, new Uint8Array(3)).userCommand(6, 101, Uint8Array.of(1));
    const parser = new DemoParser(demo.stop(6).toUint8Array());
    const log: unknown[] = [];
    parser.on("userCommand", (e) => log.push([e.tick, e.sequence, e.command?.commandNumber]));
    parser.on("parserError", (e) => log.push(e.kind));
    parser.parseAll();
    expect(log).toEqual([[5, 100, 1], "other", [6, 101, undefined]]);
  });
});

function observe(parser: DemoParser): unknown[] {
  const log: unknown[] = [];
  for (const event of ["parseStart", "tickStart", "tickEnd", "serverTick", "parseEnd"] as const) {
    parser.on(event, (payload: ParserEventMap[typeof event]) =>
      log.push([event, structuredClone(payload)]),
    );
  }
  parser.on("dataTablesReady", (e) => log.push(["classes", e.serverClasses.all().length]));
  parser.on("userMessage", (e) => log.push([e.tick, e.name]));
  // Not the message: offsets in it depend on how the data arrived.
  parser.on("parserError", (e) => log.push(e.kind));
  parser.on("entityCreated", (e) => log.push(["create", e.id, ...values(e)]));
  return log;
}

function sampleDemo(): DemoWriter {
  const demo = begin();
  demo.packet(1, netTick(1001), hint("one"));
  demo.packet(
    1,
    demo.entities([{ id: 1, enter: { classId: THING, serial: 1 }, props: { [A]: 4 } }]),
  );
  demo.packet(2, netTick(1002), hint("two"));
  return demo.packet(3, netTick(1003));
}

async function* chunksOf(data: Uint8Array, size: number): AsyncGenerator<Uint8Array> {
  for (let i = 0; i < data.length; i += size) {
    await Promise.resolve();
    yield data.slice(i, i + size);
  }
}

describe("start, ticks and end", () => {
  it("are announced in order", () => {
    const parser = new DemoParser(sampleDemo().stop(3).toUint8Array());
    const log: unknown[] = [];
    parser.on("parseStart", (e) => log.push(e.mapName));
    parser.on("tickStart", (tick) => log.push(`start ${tick}`));
    parser.on("tickEnd", (tick) => log.push(`end ${tick}`));
    parser.on("parseEnd", (e) => log.push(e));
    parser.parseAll();
    expect(log).toEqual([
      "de_test",
      ...[0, 1, 2, 3].flatMap((tick) => [`start ${tick}`, `end ${tick}`]),
      { incomplete: false, cancelled: false, error: undefined },
    ]);
    expect(parser.tickInterval).toBeCloseTo(1 / 64);
    expect(parser.currentTime).toBeCloseTo(3 / 64);
  });

  it("tell a demo without its end marker", () => {
    const whole = sampleDemo().toUint8Array();
    for (const [data, kinds] of [
      [whole, []],
      [whole.subarray(0, -3), ["truncated"]],
    ] as const) {
      const parser = new DemoParser(data);
      const errors: string[] = [];
      let end: ParserEventMap["parseEnd"] | undefined;
      parser.on("parserError", (e) => errors.push(e.kind));
      parser.on("parseEnd", (e) => (end = e));
      parser.parseAll();
      expect(errors).toEqual(kinds);
      expect(end).toEqual({ incomplete: true, cancelled: false, error: undefined });
    }
  });

  it("tell a corrupt demo", () => {
    const demo = sampleDemo().toUint8Array();
    const parser = new DemoParser(Uint8Array.from([...demo, 99, 0, 0, 0, 0, 0]));
    let end: ParserEventMap["parseEnd"] | undefined;
    parser.on("parseEnd", (e) => (end = e));
    parser.parseAll();
    expect(end).toMatchObject({ incomplete: false, cancelled: false });
    expect(end!.error).toBeInstanceOf(Error);
  });

  it("can be cut short with cancel()", async () => {
    const data = sampleDemo().stop(3).toUint8Array();
    const run = async (parse: (parser: DemoParser) => unknown): Promise<unknown[]> => {
      const parser = new DemoParser(data);
      const log: unknown[] = [];
      parser.on("tickStart", (tick) => tick === 2 && parser.cancel());
      parser.on("tickEnd", (tick) => log.push(tick));
      parser.on("parseEnd", (e) => log.push(e.cancelled));
      await parse(parser);
      return log;
    };
    const expected = [0, 1, 2, true];
    expect(await run((p) => p.parseAll())).toEqual(expected);
    expect(await run((p) => p.parseAllAsync())).toEqual(expected);
    let returned = false;
    const endless = async function* (): AsyncGenerator<Uint8Array> {
      try {
        yield data;
        for (;;) yield new Uint8Array(1);
      } finally {
        returned = true;
      }
    };
    expect(await run((p) => p.parseStream(endless()))).toEqual(expected);
    expect(returned).toBe(true);
  });
});

describe("parseStream", () => {
  const data = sampleDemo().stop(3).toUint8Array();
  const reference = new DemoParser(data);
  const expected = observe(reference);
  reference.parseAll();

  it.each([1, 7, 1000, 1073, 100_000])("sees the same in chunks of %i bytes", async (size) => {
    const parser = new DemoParser();
    const log = observe(parser);
    await parser.parseStream(chunksOf(data, size));
    expect(log).toEqual(expected);
  });

  it("reads a web stream and reports progress", async () => {
    const parser = new DemoParser();
    const log = observe(parser);
    const fractions: number[] = [];
    await parser.parseStream(new Blob([Uint8Array.from(data)]).stream(), {
      totalBytes: data.length,
      onProgress: (p) => fractions.push(p.fraction),
    });
    expect(log).toEqual(expected);
    expect(fractions.at(-1)).toBe(1);
  });

  it("does not overwrite payloads that listeners kept", async () => {
    const parser = new DemoParser();
    const kept: Uint8Array[] = [];
    parser.on("userMessage", (e) => kept.push(e.data));
    await parser.parseStream(chunksOf(data, 50));
    const texts = kept.map((bytes) => CCSUsrMsgHintText.decode(bytes).text);
    expect(texts).toEqual(["one", "two"]);
  });

  it("ends like a truncated file when the stream does", async () => {
    const cut = data.subarray(0, -20);
    const whole = new DemoParser(cut);
    const wholeLog = observe(whole);
    whole.parseAll();
    const parser = new DemoParser();
    const log = observe(parser);
    await parser.parseStream(chunksOf(cut, 64));
    expect(log).toEqual(wholeLog);
  });

  it("rejects without a demo, on stream errors and when aborted", async () => {
    await expect(new DemoParser().parseStream(chunksOf(new Uint8Array(), 1))).rejects.toThrow(
      "Empty demo file",
    );
    await expect(new DemoParser().parseStream(chunksOf(new Uint8Array(5000), 100))).rejects.toThrow(
      "Invalid demo file",
    );

    const parser = new DemoParser();
    let end: ParserEventMap["parseEnd"] | undefined;
    parser.on("parseEnd", (e) => (end = e));
    const failing = async function* (): AsyncGenerator<Uint8Array> {
      yield data.subarray(0, 2000);
      await Promise.resolve();
      throw new Error("connection lost");
    };
    await expect(parser.parseStream(failing())).rejects.toThrow("connection lost");
    expect(end!.error!.message).toBe("connection lost");

    const signal = AbortSignal.abort(new Error("enough"));
    await expect(new DemoParser().parseStream(chunksOf(data, 9), { signal })).rejects.toThrow(
      "enough",
    );
  });
});

describe("parseBroadcast", () => {
  const sync = {
    tick: 100,
    fragment: 7,
    signup_fragment: 0,
    tps: 32,
    map: "de_test",
    protocol: 4,
  };

  function server(files: Record<string, Uint8Array | object>, missFirst: string[] = []) {
    const requests: string[] = [];
    const missing = new Set(missFirst);
    const fetch = (url: string): Promise<Response> => {
      requests.push(url);
      const file = files[url];
      if (file === undefined || missing.delete(url)) {
        return Promise.resolve(new Response(null, { status: 404 }));
      }
      return Promise.resolve(
        new Response(file instanceof Uint8Array ? Uint8Array.from(file) : JSON.stringify(file)),
      );
    };
    return { fetch, requests };
  }

  const [signon, tables, ...packets] = sampleDemo().stop(3).toFragments() as [
    Uint8Array,
    Uint8Array,
    ...Uint8Array[],
  ];
  const start = Uint8Array.from([...signon, ...tables]);
  const base = "https://gotv.test/live/token/";
  const files = {
    "https://gotv.test/live/sync": { ...sync, token_redirect: "token" },
    [`${base}0/start`]: start,
    [`${base}7/full`]: packets[0]!,
    [`${base}7/delta`]: packets[1]!,
    [`${base}8/delta`]: packets[2]!,
    [`${base}9/delta`]: Uint8Array.from([...packets[3]!, ...packets[4]!]),
  };

  it.each(["https://gotv.test/live", "https://gotv.test/live/"])("follows %s", async (url) => {
    const { fetch, requests } = server(files, [`${base}8/delta`]);
    const parser = new DemoParser();
    const log = observe(parser);
    await parser.parseBroadcast(url, { fetch, retryDelayMs: 1 });

    const reference = new DemoParser(sampleDemo().stop(3).toUint8Array());
    const expected = observe(reference);
    reference.parseAll();
    expect(log.slice(1)).toEqual(expected.slice(1));
    expect(parser.header).toMatchObject({ mapName: "de_test", clientName: "GOTV Demo" });
    expect(parser.tickRate).toBe(32);
    expect(requests.map((r) => r.replace(base, ""))).toEqual([
      "https://gotv.test/live/sync",
      "0/start",
      "7/full",
      "7/delta",
      "8/delta",
      "8/delta",
      "9/delta",
    ]);
  });

  it("gives up when the server stops without ending the broadcast", async () => {
    const { [`${base}9/delta`]: _, ...unfinished } = files;
    const { fetch } = server(unfinished);
    const parser = new DemoParser();
    let end: ParserEventMap["parseEnd"] | undefined;
    parser.on("parseEnd", (e) => (end = e));
    await parser.parseBroadcast("https://gotv.test/live", {
      fetch,
      retryDelayMs: 1,
      timeoutMs: 20,
    });
    expect(end).toEqual({ incomplete: true, cancelled: false, error: undefined });
  });

  it("can be aborted while it waits", async () => {
    const { [`${base}9/delta`]: _, ...unfinished } = files;
    const { fetch } = server(unfinished);
    const controller = new AbortController();
    const parsing = new DemoParser().parseBroadcast("https://gotv.test/live", {
      fetch,
      signal: controller.signal,
    });
    setTimeout(() => controller.abort(new Error("bored")), 20);
    await expect(parsing).rejects.toThrow("bored");
  });

  it("rejects what is not a broadcast", async () => {
    const parse = (files: Record<string, object>): Promise<void> =>
      new DemoParser().parseBroadcast("https://gotv.test/live", { fetch: server(files).fetch });
    await expect(parse({})).rejects.toThrow("404");
    await expect(
      parse({ "https://gotv.test/live/sync": { ...sync, protocol: 5 } }),
    ).rejects.toThrow("protocol");
    await expect(parse({ "https://gotv.test/live/sync": sync })).rejects.toThrow("start fragment");
  });
});
