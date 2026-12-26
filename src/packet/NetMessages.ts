import {
  CSVCMsgBroadcastCommand,
  CNETMsgDisconnect,
  CNETMsgFile,
  CNETMsgNOP,
  CNETMsgPlayerAvatarData,
  CNETMsgSetConVar,
  CNETMsgSignonState,
  CNETMsgSplitScreenUser,
  CNETMsgStringCmd,
  CNETMsgTick,
  CSVCMsgBSPDecal,
  CSVCMsgClassInfo,
  CSVCMsgCmdKeyValues,
  CSVCMsgCreateStringTable,
  CSVCMsgCrosshairAngle,
  CSVCMsgEncryptedData,
  CSVCMsgEntityMsg,
  CSVCMsgFixAngle,
  CSVCMsgGameEvent,
  CSVCMsgGameEventList,
  CSVCMsgGetCvarValue,
  CSVCMsgHltvReplay,
  CSVCMsgMenu,
  CSVCMsgPacketEntities,
  CSVCMsgPaintmapData,
  CSVCMsgPrefetch,
  CSVCMsgPrint,
  CSVCMsgSendTable,
  CSVCMsgServerInfo,
  CSVCMsgSetPause,
  CSVCMsgSetView,
  CSVCMsgSounds,
  CSVCMsgSplitScreen,
  CSVCMsgTempEntities,
  CSVCMsgUpdateStringTable,
  CSVCMsgUserMessage,
  CSVCMsgVoiceData,
  CSVCMsgVoiceInit,
  NETMessages,
  SVCMessages,
} from "../generated/netmessages.js";

export interface NetMessageMap {
  net_NOP: CNETMsgNOP;
  net_Disconnect: CNETMsgDisconnect;
  net_File: CNETMsgFile;
  net_SplitScreenUser: CNETMsgSplitScreenUser;
  net_Tick: CNETMsgTick;
  net_StringCmd: CNETMsgStringCmd;
  net_SetConVar: CNETMsgSetConVar;
  net_SignonState: CNETMsgSignonState;
  net_PlayerAvatarData: CNETMsgPlayerAvatarData;
  svc_ServerInfo: CSVCMsgServerInfo;
  svc_SendTable: CSVCMsgSendTable;
  svc_ClassInfo: CSVCMsgClassInfo;
  svc_SetPause: CSVCMsgSetPause;
  svc_CreateStringTable: CSVCMsgCreateStringTable;
  svc_UpdateStringTable: CSVCMsgUpdateStringTable;
  svc_VoiceInit: CSVCMsgVoiceInit;
  svc_VoiceData: CSVCMsgVoiceData;
  svc_Print: CSVCMsgPrint;
  svc_Sounds: CSVCMsgSounds;
  svc_SetView: CSVCMsgSetView;
  svc_FixAngle: CSVCMsgFixAngle;
  svc_CrosshairAngle: CSVCMsgCrosshairAngle;
  svc_BSPDecal: CSVCMsgBSPDecal;
  svc_SplitScreen: CSVCMsgSplitScreen;
  svc_UserMessage: CSVCMsgUserMessage;
  svc_EntityMessage: CSVCMsgEntityMsg;
  svc_GameEvent: CSVCMsgGameEvent;
  svc_PacketEntities: CSVCMsgPacketEntities;
  svc_TempEntities: CSVCMsgTempEntities;
  svc_Prefetch: CSVCMsgPrefetch;
  svc_Menu: CSVCMsgMenu;
  svc_GameEventList: CSVCMsgGameEventList;
  svc_GetCvarValue: CSVCMsgGetCvarValue;
  svc_PaintmapData: CSVCMsgPaintmapData;
  svc_CmdKeyValues: CSVCMsgCmdKeyValues;
  svc_Broadcast_Command: CSVCMsgBroadcastCommand;
  svc_EncryptedData: CSVCMsgEncryptedData;
  svc_HltvReplay: CSVCMsgHltvReplay;
}

export type NetMessageName = keyof NetMessageMap;

export type NetMessage = {
  [K in NetMessageName]: {
    readonly id: number;
    readonly name: K;
    readonly message: NetMessageMap[K];
  };
}[NetMessageName];

interface NetMessageDecoder {
  readonly name: NetMessageName;
  readonly codec: { decode(input: Uint8Array): unknown };
}

const DECODERS: ReadonlyMap<number, NetMessageDecoder> = new Map<number, NetMessageDecoder>([
  [NETMessages.net_NOP, { name: "net_NOP", codec: CNETMsgNOP }],
  [NETMessages.net_Disconnect, { name: "net_Disconnect", codec: CNETMsgDisconnect }],
  [NETMessages.net_File, { name: "net_File", codec: CNETMsgFile }],
  [NETMessages.net_SplitScreenUser, { name: "net_SplitScreenUser", codec: CNETMsgSplitScreenUser }],
  [NETMessages.net_Tick, { name: "net_Tick", codec: CNETMsgTick }],
  [NETMessages.net_StringCmd, { name: "net_StringCmd", codec: CNETMsgStringCmd }],
  [NETMessages.net_SetConVar, { name: "net_SetConVar", codec: CNETMsgSetConVar }],
  [NETMessages.net_SignonState, { name: "net_SignonState", codec: CNETMsgSignonState }],
  [
    NETMessages.net_PlayerAvatarData,
    { name: "net_PlayerAvatarData", codec: CNETMsgPlayerAvatarData },
  ],
  [SVCMessages.svc_ServerInfo, { name: "svc_ServerInfo", codec: CSVCMsgServerInfo }],
  [SVCMessages.svc_SendTable, { name: "svc_SendTable", codec: CSVCMsgSendTable }],
  [SVCMessages.svc_ClassInfo, { name: "svc_ClassInfo", codec: CSVCMsgClassInfo }],
  [SVCMessages.svc_SetPause, { name: "svc_SetPause", codec: CSVCMsgSetPause }],
  [
    SVCMessages.svc_CreateStringTable,
    { name: "svc_CreateStringTable", codec: CSVCMsgCreateStringTable },
  ],
  [
    SVCMessages.svc_UpdateStringTable,
    { name: "svc_UpdateStringTable", codec: CSVCMsgUpdateStringTable },
  ],
  [SVCMessages.svc_VoiceInit, { name: "svc_VoiceInit", codec: CSVCMsgVoiceInit }],
  [SVCMessages.svc_VoiceData, { name: "svc_VoiceData", codec: CSVCMsgVoiceData }],
  [SVCMessages.svc_Print, { name: "svc_Print", codec: CSVCMsgPrint }],
  [SVCMessages.svc_Sounds, { name: "svc_Sounds", codec: CSVCMsgSounds }],
  [SVCMessages.svc_SetView, { name: "svc_SetView", codec: CSVCMsgSetView }],
  [SVCMessages.svc_FixAngle, { name: "svc_FixAngle", codec: CSVCMsgFixAngle }],
  [SVCMessages.svc_CrosshairAngle, { name: "svc_CrosshairAngle", codec: CSVCMsgCrosshairAngle }],
  [SVCMessages.svc_BSPDecal, { name: "svc_BSPDecal", codec: CSVCMsgBSPDecal }],
  [SVCMessages.svc_SplitScreen, { name: "svc_SplitScreen", codec: CSVCMsgSplitScreen }],
  [SVCMessages.svc_UserMessage, { name: "svc_UserMessage", codec: CSVCMsgUserMessage }],
  [SVCMessages.svc_EntityMessage, { name: "svc_EntityMessage", codec: CSVCMsgEntityMsg }],
  [SVCMessages.svc_GameEvent, { name: "svc_GameEvent", codec: CSVCMsgGameEvent }],
  [SVCMessages.svc_PacketEntities, { name: "svc_PacketEntities", codec: CSVCMsgPacketEntities }],
  [SVCMessages.svc_TempEntities, { name: "svc_TempEntities", codec: CSVCMsgTempEntities }],
  [SVCMessages.svc_Prefetch, { name: "svc_Prefetch", codec: CSVCMsgPrefetch }],
  [SVCMessages.svc_Menu, { name: "svc_Menu", codec: CSVCMsgMenu }],
  [SVCMessages.svc_GameEventList, { name: "svc_GameEventList", codec: CSVCMsgGameEventList }],
  [SVCMessages.svc_GetCvarValue, { name: "svc_GetCvarValue", codec: CSVCMsgGetCvarValue }],
  [SVCMessages.svc_PaintmapData, { name: "svc_PaintmapData", codec: CSVCMsgPaintmapData }],
  [SVCMessages.svc_CmdKeyValues, { name: "svc_CmdKeyValues", codec: CSVCMsgCmdKeyValues }],
  [
    SVCMessages.svc_Broadcast_Command,
    { name: "svc_Broadcast_Command", codec: CSVCMsgBroadcastCommand },
  ],
  [SVCMessages.svc_EncryptedData, { name: "svc_EncryptedData", codec: CSVCMsgEncryptedData }],
  [SVCMessages.svc_HltvReplay, { name: "svc_HltvReplay", codec: CSVCMsgHltvReplay }],
]);

export function netMessageName(id: number): NetMessageName | undefined {
  return DECODERS.get(id)?.name;
}

export function decodeNetMessage(id: number, payload: Uint8Array): NetMessage | undefined {
  const entry = DECODERS.get(id);
  if (entry === undefined) return undefined;
  return { id, name: entry.name, message: entry.codec.decode(payload) } as NetMessage;
}
