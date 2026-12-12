import itemsJson from '../../data/items.json' with { type: 'json' };
import { type ItemDefinition } from '../core/combat/types';
import { HUD_EDGE, HUD_SIZE } from '../ui/BattleSettingsMenu';

export const ITEM_BY_ID = new Map((itemsJson.items as ItemDefinition[]).map((item) => [item.id, item]));

// Scroll padding so the last tiles can scroll out from under the bottom-right HUD cluster.
export const HUD_CLEAR = HUD_EDGE + HUD_SIZE + 8;
