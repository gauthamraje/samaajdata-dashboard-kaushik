import React, { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { CLAUDE_ADD_URL, MCP_URL, claudeAskUrl } from '../config';

const EXAMPLE_QUESTIONS = [
  'What datasets are available on SamaajData?',
  'Which datasets cover water and sanitation?',
];

const focusRing =
  'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400';

async function copyText(text, selectEl) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (err) {
    if (selectEl) {
      const range = document.createRange();
      range.selectNodeContents(selectEl);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    }
    return false;
  }
}

function CopyButton({ text, label, selectRef }) {
  const [status, setStatus] = useState('idle');

  const onCopy = async () => {
    const ok = await copyText(text, selectRef?.current);
    setStatus(ok ? 'copied' : 'failed');
    setTimeout(() => setStatus('idle'), 1500);
  };

  return (
    <button
      type="button"
      onClick={onCopy}
      aria-label={label}
      className={`shrink-0 inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 rounded-md text-sm font-medium bg-[#16181D] text-white hover:bg-[#2a2d33] transition-colors ${focusRing}`}
    >
      {status === 'copied' ? (
        <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
      ) : (
        <Copy className="w-4 h-4" aria-hidden="true" />
      )}
      {status === 'copied' ? 'Copied' : status === 'failed' ? 'Select & copy' : 'Copy'}
    </button>
  );
}

function ExampleQuestionLink({ question }) {
  return (
    <a
      href={claudeAskUrl(question)}
      target="_blank"
      rel="noopener noreferrer"
      className={`w-full min-h-[44px] flex items-center justify-between gap-3 text-left text-base text-[#16181D] rounded-lg border border-[#DCD9D2] bg-[#F1EFEA] px-4 py-3 hover:border-[#9C978D] hover:bg-[#F1EFEA] transition-colors ${focusRing}`}
      aria-label={`Ask in Claude: ${question}`}
    >
      <span className="leading-relaxed">{question}</span>
      <ExternalLink className="w-4 h-4 shrink-0 text-[#4B5059]" aria-hidden="true" />
    </a>
  );
}

export default function ClaudeConnectPanel() {
  const urlRef = useRef(null);
  const chatgptUrlRef = useRef(null);

  return (
    <motion.div
      key="tab-assistant"
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.2 }}
      className="p-5 sm:p-8 flex flex-col gap-5 h-full overflow-y-auto absolute inset-0"
    >
      <div className="flex flex-col gap-3 max-w-xl">
        <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-500/90">Optional · ask with AI</p>
        <h2 className="text-xl sm:text-2xl font-medium text-[#16181D] leading-snug">
          Ask about your neighbourhood’s data
        </h2>
        <p className="text-base text-[#4B5059] leading-relaxed">
          Prefer browsing the map first. When you want questions answered in plain language, connect Claude once — it can use SamaajData (schools, health, street issues, and more).
        </p>
        <p className="text-base text-[#4B5059] leading-relaxed">
          Claude is a free AI chat app. Add SamaajData once, and Claude can answer using our data.
        </p>
        <p className="text-base text-[#4B5059] leading-relaxed">
          You'll need a free Claude account. Sign up at{' '}
          <a
            href="https://claude.ai"
            target="_blank"
            rel="noopener noreferrer"
            className={`text-emerald-400 underline underline-offset-2 hover:text-emerald-300 ${focusRing} rounded-sm`}
          >
            claude.ai
          </a>{' '}
          if you don't have one.
        </p>
      </div>

      <div className="flex flex-col gap-2 max-w-xl">
        <a
          href={CLAUDE_ADD_URL}
          target="_blank"
          rel="noopener noreferrer"
          className={`inline-flex w-full sm:w-auto sm:min-w-[220px] items-center justify-center gap-2 min-h-[48px] px-5 rounded-lg text-base font-medium bg-emerald-500 text-[#16181D] hover:bg-emerald-400 transition-colors ${focusRing}`}
        >
          Add to Claude
          <ExternalLink className="w-4 h-4" aria-hidden="true" />
        </a>
        <p className="text-sm text-[#4B5059] leading-relaxed">
          Claude opens with SamaajData filled in. Check it, then click Add.
          In a new chat, turn SamaajData on, then ask.
        </p>
      </div>

      <details className="max-w-xl rounded-lg border border-[#DCD9D2] bg-[#F1EFEA] open:bg-[#F1EFEA]">
        <summary
          className={`cursor-pointer list-outside min-h-[44px] px-4 py-3 text-base font-medium text-[#16181D] marker:text-[#4B5059] ${focusRing} rounded-lg`}
        >
          Prefer to do it yourself?
        </summary>
        <ol className="px-4 pb-4 pt-1 flex flex-col gap-4 text-base text-[#33363C] leading-relaxed list-decimal list-inside">
          <li>
            Open Claude on a computer, then go to Customize, then Connectors.
          </li>
          <li>
            Click Add custom connector. Name it SamaajData.
          </li>
          <li className="flex flex-col gap-2">
            <span>
              Paste this address, then click Add.
            </span>
            <div className="flex items-center gap-2 rounded-lg border border-[#DCD9D2] bg-[#F6F5F2]/40 pl-3 pr-1.5 py-1.5">
              <code
                ref={urlRef}
                className="flex-1 min-w-0 break-all select-all text-sm text-emerald-300"
              >
                {MCP_URL}
              </code>
              <CopyButton
                text={MCP_URL}
                label="Copy SamaajData connector address"
                selectRef={urlRef}
              />
            </div>
          </li>
        </ol>
      </details>

      <div className="flex flex-col gap-3 max-w-xl">
        <h3 className="text-base font-medium text-[#16181D]">Then try asking</h3>
        <div className="flex flex-col gap-2">
          {EXAMPLE_QUESTIONS.map((q) => (
            <ExampleQuestionLink key={q} question={q} />
          ))}
        </div>
        <p className="text-sm text-[#4B5059] leading-relaxed">
          Tap a question to open a new Claude chat with it filled in.
          Turn SamaajData on in that chat if it isn't already.
        </p>
      </div>

      <details className="max-w-xl rounded-lg border border-[#DCD9D2]/70 bg-transparent">
        <summary
          className={`cursor-pointer list-outside min-h-[44px] px-4 py-3 text-sm font-medium text-[#4B5059] marker:text-[#4B5059] ${focusRing} rounded-lg`}
        >
          ChatGPT (optional, needs a paid plan)
        </summary>
        <ol className="px-4 pb-4 pt-1 flex flex-col gap-3 text-sm text-[#4B5059] leading-relaxed list-decimal list-inside">
          <li>
            In ChatGPT, turn on Developer mode under Settings, then Connectors, then Advanced.
          </li>
          <li className="flex flex-col gap-2">
            <span>Copy this address:</span>
            <div className="flex items-center gap-2 rounded-lg border border-[#E8E5DE] bg-[#F6F5F2]/30 pl-3 pr-1.5 py-1.5">
              <code
                ref={chatgptUrlRef}
                className="flex-1 min-w-0 break-all select-all text-sm text-[#4B5059]"
              >
                {MCP_URL}
              </code>
              <CopyButton
                text={MCP_URL}
                label="Copy SamaajData connector address for ChatGPT"
                selectRef={chatgptUrlRef}
              />
            </div>
          </li>
          <li>
            Under Settings, then Connectors, choose Create, name it SamaajData, paste the address, and pick No authentication.
          </li>
        </ol>
      </details>
    </motion.div>
  );
}
