import {
  CCSUsrMsgVGUIMenu,
  CCSUsrMsgGeiger,
  CCSUsrMsgTrain,
  CCSUsrMsgHudText,
  CCSUsrMsgSayText,
  CCSUsrMsgSayText2,
  CCSUsrMsgTextMsg,
  CCSUsrMsgHudMsg,
  CCSUsrMsgResetHud,
  CCSUsrMsgGameTitle,
  CCSUsrMsgShake,
  CCSUsrMsgFade,
  CCSUsrMsgRumble,
  CCSUsrMsgCloseCaption,
  CCSUsrMsgCloseCaptionDirect,
  CCSUsrMsgSendAudio,
  CCSUsrMsgRawAudio,
  CCSUsrMsgVoiceMask,
  CCSUsrMsgRequestState,
  CCSUsrMsgDamage,
  CCSUsrMsgRadioText,
  CCSUsrMsgHintText,
  CCSUsrMsgKeyHintText,
  CCSUsrMsgProcessSpottedEntityUpdate,
  CCSUsrMsgReloadEffect,
  CCSUsrMsgAdjustMoney,
  CCSUsrMsgStopSpectatorMode,
  CCSUsrMsgKillCam,
  CCSUsrMsgDesiredTimescale,
  CCSUsrMsgCurrentTimescale,
  CCSUsrMsgAchievementEvent,
  CCSUsrMsgMatchEndConditions,
  CCSUsrMsgDisconnectToLobby,
  CCSUsrMsgPlayerStatsUpdate,
  CCSUsrMsgDisplayInventory,
  CCSUsrMsgWarmupHasEnded,
  CCSUsrMsgClientInfo,
  CCSUsrMsgXRankGet,
  CCSUsrMsgXRankUpd,
  CCSUsrMsgCallVoteFailed,
  CCSUsrMsgVoteStart,
  CCSUsrMsgVotePass,
  CCSUsrMsgVoteFailed,
  CCSUsrMsgVoteSetup,
  CCSUsrMsgServerRankRevealAll,
  CCSUsrMsgSendLastKillerDamageToClient,
  CCSUsrMsgServerRankUpdate,
  CCSUsrMsgItemPickup,
  CCSUsrMsgShowMenu,
  CCSUsrMsgBarTime,
  CCSUsrMsgAmmoDenied,
  CCSUsrMsgMarkAchievement,
  CCSUsrMsgMatchStatsUpdate,
  CCSUsrMsgItemDrop,
  CCSUsrMsgGlowPropTurnOff,
  CCSUsrMsgSendPlayerItemDrops,
  CCSUsrMsgRoundBackupFilenames,
  CCSUsrMsgSendPlayerItemFound,
  CCSUsrMsgReportHit,
  CCSUsrMsgXpUpdate,
  CCSUsrMsgQuestProgress,
  CCSUsrMsgScoreLeaderboardData,
  CCSUsrMsgPlayerDecalDigitalSignature,
  CCSUsrMsgWeaponSound,
  CCSUsrMsgUpdateScreenHealthBar,
  CCSUsrMsgEntityOutlineHighlight,
  CCSUsrMsgSSUI,
  CCSUsrMsgSurvivalStats,
  CCSUsrMsgEndOfMatchAllPlayersData,
  CCSUsrMsgRoundImpactScoreData,
  CCSUsrMsgCurrentRoundOdds,
  CCSUsrMsgDeepStats,
  CCSUsrMsgUtilMsg,
} from "../generated/cstrike15_usermessages.js";
import { userMessageName } from "../enums/UserMessageName.js";

export interface UserMessageMap {
  VGUIMenu: CCSUsrMsgVGUIMenu;
  Geiger: CCSUsrMsgGeiger;
  Train: CCSUsrMsgTrain;
  HudText: CCSUsrMsgHudText;
  SayText: CCSUsrMsgSayText;
  SayText2: CCSUsrMsgSayText2;
  TextMsg: CCSUsrMsgTextMsg;
  HudMsg: CCSUsrMsgHudMsg;
  ResetHud: CCSUsrMsgResetHud;
  GameTitle: CCSUsrMsgGameTitle;
  Shake: CCSUsrMsgShake;
  Fade: CCSUsrMsgFade;
  Rumble: CCSUsrMsgRumble;
  CloseCaption: CCSUsrMsgCloseCaption;
  CloseCaptionDirect: CCSUsrMsgCloseCaptionDirect;
  SendAudio: CCSUsrMsgSendAudio;
  RawAudio: CCSUsrMsgRawAudio;
  VoiceMask: CCSUsrMsgVoiceMask;
  RequestState: CCSUsrMsgRequestState;
  Damage: CCSUsrMsgDamage;
  RadioText: CCSUsrMsgRadioText;
  HintText: CCSUsrMsgHintText;
  KeyHintText: CCSUsrMsgKeyHintText;
  ProcessSpottedEntityUpdate: CCSUsrMsgProcessSpottedEntityUpdate;
  ReloadEffect: CCSUsrMsgReloadEffect;
  AdjustMoney: CCSUsrMsgAdjustMoney;
  StopSpectatorMode: CCSUsrMsgStopSpectatorMode;
  KillCam: CCSUsrMsgKillCam;
  DesiredTimescale: CCSUsrMsgDesiredTimescale;
  CurrentTimescale: CCSUsrMsgCurrentTimescale;
  AchievementEvent: CCSUsrMsgAchievementEvent;
  MatchEndConditions: CCSUsrMsgMatchEndConditions;
  DisconnectToLobby: CCSUsrMsgDisconnectToLobby;
  PlayerStatsUpdate: CCSUsrMsgPlayerStatsUpdate;
  DisplayInventory: CCSUsrMsgDisplayInventory;
  WarmupHasEnded: CCSUsrMsgWarmupHasEnded;
  ClientInfo: CCSUsrMsgClientInfo;
  XRankGet: CCSUsrMsgXRankGet;
  XRankUpd: CCSUsrMsgXRankUpd;
  CallVoteFailed: CCSUsrMsgCallVoteFailed;
  VoteStart: CCSUsrMsgVoteStart;
  VotePass: CCSUsrMsgVotePass;
  VoteFailed: CCSUsrMsgVoteFailed;
  VoteSetup: CCSUsrMsgVoteSetup;
  ServerRankRevealAll: CCSUsrMsgServerRankRevealAll;
  SendLastKillerDamageToClient: CCSUsrMsgSendLastKillerDamageToClient;
  ServerRankUpdate: CCSUsrMsgServerRankUpdate;
  ItemPickup: CCSUsrMsgItemPickup;
  ShowMenu: CCSUsrMsgShowMenu;
  BarTime: CCSUsrMsgBarTime;
  AmmoDenied: CCSUsrMsgAmmoDenied;
  MarkAchievement: CCSUsrMsgMarkAchievement;
  MatchStatsUpdate: CCSUsrMsgMatchStatsUpdate;
  ItemDrop: CCSUsrMsgItemDrop;
  GlowPropTurnOff: CCSUsrMsgGlowPropTurnOff;
  SendPlayerItemDrops: CCSUsrMsgSendPlayerItemDrops;
  RoundBackupFilenames: CCSUsrMsgRoundBackupFilenames;
  SendPlayerItemFound: CCSUsrMsgSendPlayerItemFound;
  ReportHit: CCSUsrMsgReportHit;
  XpUpdate: CCSUsrMsgXpUpdate;
  QuestProgress: CCSUsrMsgQuestProgress;
  ScoreLeaderboardData: CCSUsrMsgScoreLeaderboardData;
  PlayerDecalDigitalSignature: CCSUsrMsgPlayerDecalDigitalSignature;
  WeaponSound: CCSUsrMsgWeaponSound;
  UpdateScreenHealthBar: CCSUsrMsgUpdateScreenHealthBar;
  EntityOutlineHighlight: CCSUsrMsgEntityOutlineHighlight;
  SSUI: CCSUsrMsgSSUI;
  SurvivalStats: CCSUsrMsgSurvivalStats;
  EndOfMatchAllPlayersData: CCSUsrMsgEndOfMatchAllPlayersData;
  RoundImpactScoreData: CCSUsrMsgRoundImpactScoreData;
  CurrentRoundOdds: CCSUsrMsgCurrentRoundOdds;
  DeepStats: CCSUsrMsgDeepStats;
  UtilMsg: CCSUsrMsgUtilMsg;
}

export type UserMessageName = keyof UserMessageMap;

export type UserMessage = {
  [K in UserMessageName]: { readonly name: K; readonly message: UserMessageMap[K] };
}[UserMessageName];

export type OpaqueUserMessageName = "UpdateTeamMoney" | "DisconnectToLobby2";

/** `UpdateTeamMoney` and `DisconnectToLobby2` have no published schema and stay undecoded. */
const CODECS: {
  readonly [K in UserMessageName]: { decode(input: Uint8Array): UserMessageMap[K] };
} = {
  VGUIMenu: CCSUsrMsgVGUIMenu,
  Geiger: CCSUsrMsgGeiger,
  Train: CCSUsrMsgTrain,
  HudText: CCSUsrMsgHudText,
  SayText: CCSUsrMsgSayText,
  SayText2: CCSUsrMsgSayText2,
  TextMsg: CCSUsrMsgTextMsg,
  HudMsg: CCSUsrMsgHudMsg,
  ResetHud: CCSUsrMsgResetHud,
  GameTitle: CCSUsrMsgGameTitle,
  Shake: CCSUsrMsgShake,
  Fade: CCSUsrMsgFade,
  Rumble: CCSUsrMsgRumble,
  CloseCaption: CCSUsrMsgCloseCaption,
  CloseCaptionDirect: CCSUsrMsgCloseCaptionDirect,
  SendAudio: CCSUsrMsgSendAudio,
  RawAudio: CCSUsrMsgRawAudio,
  VoiceMask: CCSUsrMsgVoiceMask,
  RequestState: CCSUsrMsgRequestState,
  Damage: CCSUsrMsgDamage,
  RadioText: CCSUsrMsgRadioText,
  HintText: CCSUsrMsgHintText,
  KeyHintText: CCSUsrMsgKeyHintText,
  ProcessSpottedEntityUpdate: CCSUsrMsgProcessSpottedEntityUpdate,
  ReloadEffect: CCSUsrMsgReloadEffect,
  AdjustMoney: CCSUsrMsgAdjustMoney,
  StopSpectatorMode: CCSUsrMsgStopSpectatorMode,
  KillCam: CCSUsrMsgKillCam,
  DesiredTimescale: CCSUsrMsgDesiredTimescale,
  CurrentTimescale: CCSUsrMsgCurrentTimescale,
  AchievementEvent: CCSUsrMsgAchievementEvent,
  MatchEndConditions: CCSUsrMsgMatchEndConditions,
  DisconnectToLobby: CCSUsrMsgDisconnectToLobby,
  PlayerStatsUpdate: CCSUsrMsgPlayerStatsUpdate,
  DisplayInventory: CCSUsrMsgDisplayInventory,
  WarmupHasEnded: CCSUsrMsgWarmupHasEnded,
  ClientInfo: CCSUsrMsgClientInfo,
  XRankGet: CCSUsrMsgXRankGet,
  XRankUpd: CCSUsrMsgXRankUpd,
  CallVoteFailed: CCSUsrMsgCallVoteFailed,
  VoteStart: CCSUsrMsgVoteStart,
  VotePass: CCSUsrMsgVotePass,
  VoteFailed: CCSUsrMsgVoteFailed,
  VoteSetup: CCSUsrMsgVoteSetup,
  ServerRankRevealAll: CCSUsrMsgServerRankRevealAll,
  SendLastKillerDamageToClient: CCSUsrMsgSendLastKillerDamageToClient,
  ServerRankUpdate: CCSUsrMsgServerRankUpdate,
  ItemPickup: CCSUsrMsgItemPickup,
  ShowMenu: CCSUsrMsgShowMenu,
  BarTime: CCSUsrMsgBarTime,
  AmmoDenied: CCSUsrMsgAmmoDenied,
  MarkAchievement: CCSUsrMsgMarkAchievement,
  MatchStatsUpdate: CCSUsrMsgMatchStatsUpdate,
  ItemDrop: CCSUsrMsgItemDrop,
  GlowPropTurnOff: CCSUsrMsgGlowPropTurnOff,
  SendPlayerItemDrops: CCSUsrMsgSendPlayerItemDrops,
  RoundBackupFilenames: CCSUsrMsgRoundBackupFilenames,
  SendPlayerItemFound: CCSUsrMsgSendPlayerItemFound,
  ReportHit: CCSUsrMsgReportHit,
  XpUpdate: CCSUsrMsgXpUpdate,
  QuestProgress: CCSUsrMsgQuestProgress,
  ScoreLeaderboardData: CCSUsrMsgScoreLeaderboardData,
  PlayerDecalDigitalSignature: CCSUsrMsgPlayerDecalDigitalSignature,
  WeaponSound: CCSUsrMsgWeaponSound,
  UpdateScreenHealthBar: CCSUsrMsgUpdateScreenHealthBar,
  EntityOutlineHighlight: CCSUsrMsgEntityOutlineHighlight,
  SSUI: CCSUsrMsgSSUI,
  SurvivalStats: CCSUsrMsgSurvivalStats,
  EndOfMatchAllPlayersData: CCSUsrMsgEndOfMatchAllPlayersData,
  RoundImpactScoreData: CCSUsrMsgRoundImpactScoreData,
  CurrentRoundOdds: CCSUsrMsgCurrentRoundOdds,
  DeepStats: CCSUsrMsgDeepStats,
  UtilMsg: CCSUsrMsgUtilMsg,
};

export const USER_MESSAGE_NAMES = Object.freeze(Object.keys(CODECS)) as readonly UserMessageName[];

export function decodeUserMessage(id: number, data: Uint8Array): UserMessage | undefined {
  const name = userMessageName(id);
  if (name === undefined || !Object.hasOwn(CODECS, name)) return undefined;
  return { name, message: CODECS[name as UserMessageName].decode(data) } as UserMessage;
}
