import { describe, expect, it } from 'vitest';
import { registerStage, takeStartChapterId } from '../../src/core/data/customStage';
import { chapterMaps, chapters } from '../../src/core/data/chapterData';
import { chapterDialogues } from '../../src/core/data/dialogues';
import sample from '../../data/stages/sample_ben_do.stage.json' with { type: 'json' };

describe('playing a hand-made stage (PLAN item 181)', () => {
  it('màn tự nhập được thêm vào bảng chương để game mở ngay', () => {
    const id = registerStage(sample);
    expect(id).toBe('sample_ben_do');
    expect(chapters[id]?.name).toBe(sample.chapter.name);
    expect(chapterMaps[id]?.width).toBe(10);
    expect(chapterDialogues[id]?.opening[0]?.text).toBe(sample.chapter.objective.description);
    expect(takeStartChapterId()).toBe(id);
    expect(takeStartChapterId()).toBeNull();
  });

  it('refuses a stage whose id is already a game chapter', () => {
    const clash = JSON.parse(JSON.stringify(sample));
    clash.chapter.id = 'chapter_01';
    expect(() => registerStage(clash)).toThrow('trùng một chương có sẵn');
    expect(chapters.chapter_01?.name).not.toBe(sample.chapter.name);
  });
});

describe('stage editor entry point (PLAN item 182)', () => {
  it('màn hình tiêu đề không có lối vào trình sửa màn', async () => {
    const { renderToString } = await import('react-dom/server');
    const React = await import('react');
    const { TitleScreen } = await import('../../src/ui/TitleScreen');
    const noop = () => {};
    const html = renderToString(React.createElement(TitleScreen, {
      onStartNewGame: noop, onOpenSaveSlots: noop, onOpenWorldMap: noop, onContinueGame: noop,
      isMuted: true, onToggleMute: noop, difficulty: 'normal', onDifficultyChange: noop,
    } as never));
    // PLAN item 236 (owner 2026-12-14): the link was taken off the title screen.
    expect(html).not.toContain('href="/?editor"');
    expect(html).not.toContain('TRÌNH SỬA MÀN');
  });
});
