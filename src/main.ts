import './styles.css';
import { Game } from './game/Game';

const canvas = document.getElementById('gl');
const ui = document.getElementById('ui');
if (!(canvas instanceof HTMLCanvasElement) || !ui) {
  throw new Error('页面缺少画布或界面根节点');
}

new Game(canvas, ui);
