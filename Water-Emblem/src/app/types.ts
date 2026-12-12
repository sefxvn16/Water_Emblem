import type { useGameState } from './useGameState';
import type { useChapterLoading } from './useChapterLoading';
import type { useBoardDerived } from './useBoardDerived';
import type { useActionCore } from './useActionCore';
import type { useTileInput } from './useTileInput';
import type { useUnitCommands } from './useUnitCommands';
import type { useItemCommands } from './useItemCommands';
import type { useBattleFlow } from './useBattleFlow';

export type GameStateApi = ReturnType<typeof useGameState>;
export type ChapterLoadingApi = ReturnType<typeof useChapterLoading>;
export type BoardDerivedApi = ReturnType<typeof useBoardDerived>;
export type ActionCoreApi = ReturnType<typeof useActionCore>;
export type TileInputApi = ReturnType<typeof useTileInput>;
export type UnitCommandsApi = ReturnType<typeof useUnitCommands>;
export type ItemCommandsApi = ReturnType<typeof useItemCommands>;
export type BattleFlowApi = ReturnType<typeof useBattleFlow>;

/** Everything the battle screen components read (PLAN item 57). */
export type Game = GameStateApi & ChapterLoadingApi & BoardDerivedApi & ActionCoreApi & TileInputApi & UnitCommandsApi & ItemCommandsApi & BattleFlowApi;
