import './styles.css';
import { Game } from './game/game';

/**
 * Entry point. Two layers: a full-screen WebGL canvas (#world) and the
 * DOM UI on top (#ui). Saves live in localStorage.
 */
const worldRoot = document.getElementById('world')!;
const uiRoot = document.getElementById('ui')!;

const game = new Game(worldRoot, uiRoot, window.localStorage);
game.showTitle();

declare global {
  interface Window {
    __dv: { game: Game; state: () => ReturnType<Game['debugState']> };
  }
}
window.__dv = { game, state: () => game.debugState() };
