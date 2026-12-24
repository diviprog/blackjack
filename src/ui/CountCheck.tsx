import { useState, type FormEvent } from 'react';
import { parseCountInput, type CheckRecord } from '../game/session';
import { signed } from './format';

interface Props {
  result: CheckRecord | null;
  onSubmit(count: number): void;
  onContinue(): void;
}

/** Covers the table so the cards cannot be recounted, and asks for the running count. */
export default function CountCheck({ result, onSubmit, onContinue }: Props) {
  const [text, setText] = useState('');
  const count = parseCountInput(text);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (count !== null) onSubmit(count);
  }

  function flipSign() {
    const t = text.trim().replace(/^\+/, '');
    setText(t.startsWith('-') ? t.slice(1) : '-' + t);
  }

  if (result) {
    const off = Math.abs(result.said - result.actual);
    return (
      <div className="cover">
        <p className="check-result">
          You said {signed(result.said)}. Actual {signed(result.actual)}.{' '}
          {off === 0 ? 'Exactly right.' : 'Off by ' + off + '.'}
        </p>
        <button className="primary" onClick={onContinue} autoFocus>
          Continue
        </button>
      </div>
    );
  }

  return (
    <form className="cover" onSubmit={submit}>
      <label htmlFor="count">What's the running count?</label>
      <div className="count-entry">
        <button type="button" onClick={flipSign} aria-label="Switch between plus and minus">
          +/−
        </button>
        <input
          id="count"
          inputMode="numeric"
          autoComplete="off"
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      <button className="primary" type="submit" disabled={count === null}>
        Submit
      </button>
    </form>
  );
}
