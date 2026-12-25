/* hooks for deterministic screenshots: set __manual before load, then drive __frame yourself. The live well is then at window.__well, and __fine() finishes the drawing on screen */
interface Window {
  __manual?: boolean;
  __hold?: boolean;
  __still?: import('./engine/well/types').Shape; // the drawing to take a picture of: it then fills the window exactly
  __frame?: (dt: number) => void;
}
