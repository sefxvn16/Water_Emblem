// Owner 2026-12-13 (PLAN 224): Mount/Dismount alone sits in the bottom-right
// corner, so it never covers the tile beside the selected unit.
import { describe, expect, it } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { ActionMenuWindow } from '../../src/ui/ActionMenuWindow';

const noop = () => {};
const handlers = new Proxy({}, { get: () => noop }) as Record<string, () => void>;

describe('Dismount button placement', () => {
  it('renders Mount/Dismount alone in the bottom-right corner', () => {
    const html = renderToString(React.createElement(ActionMenuWindow, {
      ...handlers,
      anchorTile: { x: 3, y: 3 },
      mountLabel: 'Dismount',
      actions: null,
    } as unknown as React.ComponentProps<typeof ActionMenuWindow>));
    expect(html).toContain('data-side="corner"');
    expect(html).toMatch(/right:16px;bottom:16px/);
    expect(html).toContain('aria-label="Dismount"');
  });
});
