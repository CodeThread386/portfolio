import type { Page, Ui } from '../engine/page';

export interface Props {
  ui: Ui;
  page: Page | null;
}

export const GITHUB = 'https://github.com/CodeThread386';

export function ViewToggle({ ui, page, className = 'flat' }: Props & { className?: string }) {
  return (
    <button className={className} type="button" onClick={() => page?.toggleFlat()}>
      {ui.flat ? 'Baori view' : 'Simple view'}
    </button>
  );
}

const SECTIONS = ['Home', 'Work', 'Experience', 'Skills', 'About', 'Contact'];

export default function Header({ ui, page }: Props) {
  return (
    <header id="top">
      <div className="cap">
        <a className="me" href="#home">Sarthak Trivedi</a>
        <nav aria-label="Sections">
          <i id="here" aria-hidden="true" />
          {SECTIONS.map((s) => (
            <a key={s} href={'#' + s.toLowerCase()}>{s}</a>
          ))}
          <a className="x" href="#resume">Resume</a>
          <a className="x" href={GITHUB}>GitHub</a>
          <ViewToggle ui={ui} page={page} className="x flat" />
        </nav>
      </div>
      <div className="cap side">
        <a href="#resume">Resume</a>
        <a href={GITHUB}>GitHub</a>
        <ViewToggle ui={ui} page={page} />
      </div>
    </header>
  );
}
