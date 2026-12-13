// Everything for the developer tool pages. Loaded lazily from main.tsx, so other
// pages never download this code or its styles. All tools run in the browser.

import './dev.css';
import type { ToolPageData } from '../../seo/pages';
import { JsonFormatter } from './Json';
import { Base64Tool } from './Base64';
import { UrlTool } from './Url';
import { UuidTool } from './Uuid';
import { RegexTool } from './Regex';
import { ColorTool } from './Color';

export default function DevToolView({ page }: { page: ToolPageData }) {
  switch (page.dev) {
    case 'json':
      return <JsonFormatter />;
    case 'base64':
      return <Base64Tool />;
    case 'url':
      return <UrlTool />;
    case 'uuid':
      return <UuidTool />;
    case 'regex':
      return <RegexTool />;
    case 'color':
      return <ColorTool />;
    default:
      return null;
  }
}
