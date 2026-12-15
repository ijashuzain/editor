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
import { JwtTool } from './Jwt';
import { HashTool } from './Hash';
import { TimestampTool } from './Timestamp';
import { CronTool } from './Cron';
import { CsvTool } from './Csv';
import { SqlTool } from './Sql';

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
    case 'jwt':
      return <JwtTool />;
    case 'hash':
      return <HashTool />;
    case 'timestamp':
      return <TimestampTool />;
    case 'cron':
      return <CronTool />;
    case 'csv':
      return <CsvTool />;
    case 'sql':
      return <SqlTool />;
    default:
      return null;
  }
}
