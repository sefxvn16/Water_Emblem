import React from 'react';
import { useGameState } from './app/useGameState';
import { useChapterLoading } from './app/useChapterLoading';
import { useBoardDerived } from './app/useBoardDerived';
import { useActionCore } from './app/useActionCore';
import { useTileInput } from './app/useTileInput';
import { useUnitCommands } from './app/useUnitCommands';
import { useItemCommands } from './app/useItemCommands';
import { useBattleFlow } from './app/useBattleFlow';
import { BattleScreen } from './app/BattleScreen';
import { BattleWindows } from './app/BattleWindows';
import { StoryScreens } from './app/StoryScreens';
import type { Game } from './app/types';

/**
 * Battle screen root (PLAN item 57). State, derived board data and handlers
 * live in the hooks under src/app/, rules in src/core/, and the markup in the
 * three screen components; this file only wires them together.
 */
export const App: React.FC = () => {
  const stateApi = useGameState();
  const chapterApi = useChapterLoading({ ...stateApi });
  const derivedApi = useBoardDerived({ ...stateApi, ...chapterApi });
  const coreApi = useActionCore({ ...stateApi, ...chapterApi, ...derivedApi });
  const tileApi = useTileInput({ ...stateApi, ...chapterApi, ...derivedApi, ...coreApi });
  const actionsApi = useUnitCommands({ ...stateApi, ...chapterApi, ...derivedApi, ...coreApi, ...tileApi });
  const itemsApi = useItemCommands({ ...stateApi, ...chapterApi, ...derivedApi, ...coreApi, ...tileApi, ...actionsApi });
  const flowApi = useBattleFlow({ ...stateApi, ...chapterApi, ...derivedApi, ...coreApi, ...tileApi, ...actionsApi, ...itemsApi });
  const g: Game = { ...stateApi, ...chapterApi, ...derivedApi, ...coreApi, ...tileApi, ...actionsApi, ...itemsApi, ...flowApi };

  return (
    <div>
      <BattleScreen g={g} />
      <BattleWindows g={g} />
      <StoryScreens g={g} />
    </div>
  );
};

export default App;
