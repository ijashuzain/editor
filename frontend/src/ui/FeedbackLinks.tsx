import { feedbackHref } from '../feedback/catalog';
import './feedback.css';

/** Small links under a tool: report a problem with it, ask for something new, or get help. */
export function ToolFeedbackLinks({ feature }: { feature: string }) {
  const from = typeof location !== 'undefined' ? location.pathname : '';
  return (
    <p className="tool-feedback">
      <a href={feedbackHref('bug', feature, from)}>Report a problem</a>
      <span aria-hidden="true">·</span>
      <a href={feedbackHref('feature', feature, from)}>Request a feature</a>
      <span aria-hidden="true">·</span>
      <a href={feedbackHref('support', feature, from)}>Get help</a>
    </p>
  );
}
