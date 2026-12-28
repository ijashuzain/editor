// Line tools: remove duplicate lines, sort lines, remove line breaks. Each shows
// the text in one box and the result, updated as you type, in a second box below.

import { useDeferredValue, useMemo, useState } from 'react';
import { Shuffle } from 'lucide-react';
import { BREAK_MODES, SORT_ORDERS, cryptoRandom, lineCount, removeDuplicateLines, removeLineBreaks, sortLines } from '../../text/lines';
import type { BreakMode, SortOrder } from '../../text/lines';
import { Bar, Check, Choice, ClearButton, CopyButton, DownloadButton, OpenButton, TextBox, useStoredText } from './common';

const fmt = (n: number) => n.toLocaleString();
const lines = (n: number) => `${fmt(n)} ${n === 1 ? 'line' : 'lines'}`;

/** The input box with its buttons, shared by the three tools. */
function Input({ text, setText, placeholder }: { text: string; setText: (v: string) => void; placeholder: string }) {
  return (
    <>
      <TextBox label="Your text" value={text} onChange={setText} placeholder={placeholder} rows={10} />
      <Bar>
        <span className="txt-meta">{lines(lineCount(text))}</span>
        <span className="grow" />
        <OpenButton onText={setText} />
        <ClearButton disabled={!text} onClear={() => setText('')} />
      </Bar>
    </>
  );
}

function Output({ text, status, name }: { text: string; status: string; name: string }) {
  return (
    <>
      <TextBox label="Result" value={text} readOnly rows={10} />
      <Bar>
        <span className="txt-meta" aria-live="polite">
          {status}
        </span>
        <span className="grow" />
        <DownloadButton text={text} name={name} />
        <CopyButton text={text} primary label="Copy result" />
      </Bar>
    </>
  );
}

/* ---------- remove duplicate lines ---------- */

export function RemoveDuplicates() {
  const [text, setText] = useStoredText('dedupe');
  const [ignoreCase, setIgnoreCase] = useState(false);
  const [trim, setTrim] = useState(true);
  const [removeEmpty, setRemoveEmpty] = useState(false);
  const input = useDeferredValue(text);
  const r = useMemo(() => removeDuplicateLines(input, { ignoreCase, trim, removeEmpty }), [input, ignoreCase, trim, removeEmpty]);
  const status = !input ? ' ' : r.removed ? `Removed ${lines(r.removed)} · ${lines(r.kept)} left` : `No duplicate lines · ${lines(r.kept)}`;
  return (
    <div className="txt">
      <Input text={text} setText={setText} placeholder="Paste a list, one item per line" />
      <div className="txt-opts">
        <Check checked={ignoreCase} onChange={setIgnoreCase}>
          Ignore capitals
        </Check>
        <Check checked={trim} onChange={setTrim}>
          Ignore spaces at the ends
        </Check>
        <Check checked={removeEmpty} onChange={setRemoveEmpty}>
          Remove empty lines
        </Check>
      </div>
      <Output text={r.text} status={status} name="unique-lines.txt" />
    </div>
  );
}

/* ---------- sort lines ---------- */

export function SortLines() {
  const [text, setText] = useStoredText('sort');
  const [order, setOrder] = useState<SortOrder>('az');
  const [ignoreCase, setIgnoreCase] = useState(true);
  const [removeEmpty, setRemoveEmpty] = useState(true);
  const [unique, setUnique] = useState(false);
  const [round, setRound] = useState(0);
  const input = useDeferredValue(text);
  const sorted = useMemo(
    () => sortLines(input, { order, ignoreCase, removeEmpty, unique }, cryptoRandom),
    // round is only there to ask for a new shuffle.
    [input, order, ignoreCase, removeEmpty, unique, round],
  );
  return (
    <div className="txt">
      <Input text={text} setText={setText} placeholder="Paste a list, one item per line" />
      <Choice label="Order" value={order} options={SORT_ORDERS} onChange={setOrder} />
      <div className="txt-opts">
        <Check checked={ignoreCase} onChange={setIgnoreCase}>
          Ignore capitals
        </Check>
        <Check checked={removeEmpty} onChange={setRemoveEmpty}>
          Remove empty lines
        </Check>
        <Check checked={unique} onChange={setUnique}>
          Remove duplicates
        </Check>
        {order === 'shuffle' && (
          <button className="btn outline" disabled={!text} onClick={() => setRound((n) => n + 1)}>
            <Shuffle size={15} strokeWidth={1.5} /> Shuffle again
          </button>
        )}
      </div>
      <Output text={sorted} status={input ? lines(lineCount(sorted)) : ' '} name="sorted-lines.txt" />
    </div>
  );
}

/* ---------- remove line breaks ---------- */

export function RemoveLineBreaks() {
  const [text, setText] = useStoredText('breaks');
  const [mode, setMode] = useState<BreakMode>('paragraphs');
  const [extraSpaces, setExtraSpaces] = useState(true);
  const input = useDeferredValue(text);
  const out = useMemo(() => removeLineBreaks(input, { mode, extraSpaces, joiner: ' ' }), [input, mode, extraSpaces]);
  const saved = input.length - out.length;
  const status = !input ? ' ' : `${lines(lineCount(out))} · ${fmt(saved > 0 ? saved : 0)} ${saved === 1 ? 'character' : 'characters'} removed`;
  return (
    <div className="txt">
      <Input text={text} setText={setText} placeholder="Paste text copied from a PDF, an email or a web page" />
      <Choice label="Line breaks" value={mode} options={BREAK_MODES} onChange={setMode} />
      <div className="txt-opts">
        <Check checked={extraSpaces} onChange={setExtraSpaces}>
          Remove extra spaces and tabs
        </Check>
      </div>
      <Output text={out} status={status} name="text.txt" />
    </div>
  );
}
