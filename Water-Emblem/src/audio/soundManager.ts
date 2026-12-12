import { Howl, Howler } from 'howler';
import type { MoveType } from '../core/grid/types';

import { soundSourceList, type BgmTrackId, type SfxTrackId } from './soundSources';

export type { BgmTrackId, SfxTrackId };

class SoundManager {
  private bgmCache: Map<BgmTrackId, Howl> = new Map();
  private sfxCache: Map<SfxTrackId, Howl> = new Map();
  private currentBgmId: BgmTrackId | null = null;
  private currentBgmHowl: Howl | null = null;

  private _bgmVolume = 0.35;
  private _sfxVolume = 0.6;
  private _isMuted = false;

  constructor() {
    if (typeof window !== 'undefined') {
      const savedMute = localStorage.getItem('we_sound_muted');
      if (savedMute !== null) this._isMuted = savedMute === 'true';

      const savedBgm = localStorage.getItem('we_sound_bgm_vol');
      if (savedBgm !== null) this._bgmVolume = Math.max(0, Math.min(1, parseFloat(savedBgm)));

      const savedSfx = localStorage.getItem('we_sound_sfx_vol');
      if (savedSfx !== null) this._sfxVolume = Math.max(0, Math.min(1, parseFloat(savedSfx)));

      Howler.mute(this._isMuted);
    }
  }

  get bgmVolume(): number {
    return this._bgmVolume;
  }

  set bgmVolume(val: number) {
    this._bgmVolume = Math.max(0, Math.min(1, val));
    if (this.currentBgmHowl) {
      this.currentBgmHowl.volume(this._bgmVolume);
    }
    if (typeof window !== 'undefined') {
      localStorage.setItem('we_sound_bgm_vol', this._bgmVolume.toString());
    }
  }

  get sfxVolume(): number {
    return this._sfxVolume;
  }

  set sfxVolume(val: number) {
    this._sfxVolume = Math.max(0, Math.min(1, val));
    if (typeof window !== 'undefined') {
      localStorage.setItem('we_sound_sfx_vol', this._sfxVolume.toString());
    }
  }

  get isMuted(): boolean {
    return this._isMuted;
  }

  set isMuted(val: boolean) {
    this._isMuted = val;
    Howler.mute(val);
    if (typeof window !== 'undefined') {
      localStorage.setItem('we_sound_muted', val.toString());
    }
  }

  toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    return this.isMuted;
  }

  playBgm(trackId: BgmTrackId, loop = true): void {
    if (typeof window === 'undefined') return;
    if (this.currentBgmId === trackId && this.currentBgmHowl && this.currentBgmHowl.playing()) {
      return;
    }

    if (this.currentBgmHowl) {
      const oldHowl = this.currentBgmHowl;
      oldHowl.fade(oldHowl.volume(), 0, 400);
      setTimeout(() => oldHowl.stop(), 400);
    }

    let howl = this.bgmCache.get(trackId);
    if (!howl) {
      howl = new Howl({
        src: soundSourceList('bgm', trackId),
        loop,
        volume: this._bgmVolume,
        html5: true, // Use streaming for larger BGM tracks
      });
      this.bgmCache.set(trackId, howl);
    }

    this.currentBgmId = trackId;
    this.currentBgmHowl = howl;
    howl.volume(0);
    howl.play();
    howl.fade(0, this._bgmVolume, 500);
  }

  stopBgm(fadeDuration = 400): void {
    if (!this.currentBgmHowl) return;
    const howl = this.currentBgmHowl;
    howl.fade(howl.volume(), 0, fadeDuration);
    setTimeout(() => {
      howl.stop();
      if (this.currentBgmHowl === howl) {
        this.currentBgmHowl = null;
        this.currentBgmId = null;
      }
    }, fadeDuration);
  }

  playSfx(trackId: SfxTrackId): void {
    if (typeof window === 'undefined') return;
    let howl = this.sfxCache.get(trackId);
    if (!howl) {
      howl = new Howl({
        src: soundSourceList('sfx', trackId),
        volume: this._sfxVolume,
      });
      this.sfxCache.set(trackId, howl);
    }
    howl.volume(this._sfxVolume);
    howl.play();
  }

  playWeaponHit(weaponType: string): void {
    const type = weaponType.toLowerCase();
    if (type.includes('lance')) {
      this.playSfx('lance');
    } else if (type.includes('axe')) {
      this.playSfx('axe');
    } else if (type.includes('bow')) {
      this.playSfx('bow');
    } else {
      this.playSfx('sword');
    }
  }

  playMoveStep(moveType: MoveType): void {
    if (moveType === 'cavalry') {
      this.playSfx('step_horse');
    } else if (moveType === 'flier') {
      this.playSfx('step_pegasus');
    } else if (moveType === 'armor') {
      this.playSfx('step_armor');
    } else {
      this.playSfx('step_foot');
    }
  }
}

export const soundManager = new SoundManager();
