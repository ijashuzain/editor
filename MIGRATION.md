# Moving editor from InterServer to instabox

editor has no database and keeps no uploads, so the move is: deploy the same
build to an instabox.sh machine, copy two small things from the VPS, then send
`editor.is-live.dev` to the new machine through a Cloudflare Worker. Until the
last step, the live site keeps running on InterServer and nothing changes for
visitors.

## Before you start: instabox's free plan

- A free machine pauses after 30 idle minutes (fixed). A visit or the
  keep-awake ping wakes it, and the visit waits for the resume.
- A free machine also stops after its maximum run time (2 hours at first,
  growing to 8 hours with use) and then has a cooldown of 5 to 20 minutes,
  growing to about 2 hours after repeated ones. During a cooldown the URL
  answers 409 and no ping can wake it.
- So the free plan suits development, but cannot serve the live site all day.
  For production, a paid plan lets you turn pausing off and has no maximum run
  time (see instabox's pricing page).
- Request bodies are capped at 32 MiB on free; editor's largest upload is 31 MB.

## What you set in GitHub

Settings > Secrets and variables > Actions.

| Name | Kind | Value |
| --- | --- | --- |
| `INSTABOX_SSH` | secret | The part after `ssh ` in the line from step 2: `ibssh_...@<host>` |
| `INSTABOX_SSH_PORT` | variable | Only if that line shows `-p <port>`: the port. Default 22. |
| `INSTABOX_PORT_TOKEN` | secret | The token after `?_token=` in the private port link (step 5). |
| `KEEPALIVE_URL` | variable | `https://8080-<machine id>.instabox.tech/api/health` (step 5) |
| `KEEPALIVE_ENABLED` | variable | `true` to ping, `false` (or no variable) to stop. |
| `DEPLOY_TARGET` | variable | `interserver` (default), `both`, or `instabox` (step 8). |

The existing `VPS_HOST`, `VPS_USER` and `VPS_SSH_KEY` secrets stay until step 9.
No password is needed anywhere.

## Steps

1. **Create the machine** (on your computer, with the instabox CLI):

   ```bash
   instabox create --name editor
   ```

2. **Make an SSH token for GitHub Actions**:

   ```bash
   instabox ssh-token editor --ttl never
   ```

   It prints `ssh ibssh_...@<host>` (and possibly `-p <port>`). Anyone with this
   line can open a shell, so put it only into the `INSTABOX_SSH` secret. Revoke
   it any time with `instabox ssh-token --revoke editor`. Check that the login
   can use sudo without a password (the deploy needs it):

   ```bash
   instabox ssh editor -- 'id -u; sudo -n true && echo sudo ok'
   ```

3. **Add the `INSTABOX_SSH` secret** (and `INSTABOX_SSH_PORT` if needed).

4. **First deploy to instabox**: Actions > Deploy > Run workflow, target
   `instabox`. It installs nginx, Python and rsync on the machine, the backend as
   the `editor-backend` service, and nginx on port 8080, then checks the page and
   `/api/health` locally. Pushes to main still deploy only to InterServer.

5. **Publish port 8080**, as a private port so only the Worker and the ping can
   reach it (a public port would let anyone skip the per-visitor rate limits):

   ```bash
   instabox port publish editor 8080 --private
   ```

   Open the printed link to check the site, then save the token after
   `?_token=` as `INSTABOX_PORT_TOKEN`, and the URL plus `/api/health` as
   `KEEPALIVE_URL`.

6. **Copy settings and the font cache from InterServer**. Merge this branch
   first and let the normal InterServer deploy run (or run Deploy with target
   `both`), so the script is on the VPS. Then, on the VPS as root:

   ```bash
   bash /opt/editor/app/deploy/instabox/copy_from_interserver.sh   # add the port if not 22
   ```

   It asks for the `ibssh_...@<host>` line without echoing it, copies
   `/etc/editor/backend.env` and `/var/cache/editor`, restarts the service and
   prints `/api/health` from the new machine.

7. **Keep it awake while you develop**: set `KEEPALIVE_ENABLED` to `true`.
   The Keep instabox awake workflow then pings every 20 minutes from about 08:30
   to 23:10 India time. Set it to `false` to stop.

8. **Send the domain to instabox** (the cut-over). instabox routes by host
   name, and Cloudflare only lets Enterprise plans rewrite the Host header, so a
   Worker does it:
   1. Cloudflare dashboard > Workers & Pages > Create > Worker, named
      `editor-proxy`. Paste `deploy/instabox/cloudflare-worker.js` and deploy.
   2. In the Worker's Settings > Variables and Secrets, add the variable
      `INSTABOX_ORIGIN` = `https://8080-<machine id>.instabox.tech` and the
      secret `INSTABOX_PORT_TOKEN` = the port token.
   3. Check the `editor.is-live.dev` DNS record is Proxied (orange cloud). If
      the domain is not on Cloudflare yet, move it there first.
   4. Add the route `editor.is-live.dev/*` to the Worker (Settings > Domains &
      Routes > Add > Route, zone `is-live.dev`). From then on visitors are
      served by instabox. The DNS record itself does not change.
   5. Set `DEPLOY_TARGET` to `instabox`, so pushes to main deploy there.

   The free Workers plan allows 100,000 requests a day; every file a visit loads
   counts. Workers Paid ($5 a month) raises that to 10 million a month.

   **Rollback**: delete the Worker route. Traffic goes straight back to
   InterServer, and setting `DEPLOY_TARGET` to `interserver` resumes deploys there.

9. **Retire editor on InterServer** after a few quiet days. On the VPS as root
   (other apps on the VPS are not touched):

   ```bash
   systemctl disable --now editor-backend
   rm -f /etc/nginx/sites-enabled/editor.conf && nginx -t && systemctl reload nginx
   ```

   Then delete the `VPS_HOST`, `VPS_USER` and `VPS_SSH_KEY` secrets.

## When development ends

Set `KEEPALIVE_ENABLED` to `false`, or delete
`.github/workflows/keep-awake.yml`. The repository is private, so each ping uses
an Actions minute: about 45 a day (around 1,350 a month), and GitHub Free
includes 2,000 a month for private repositories, shared with deploys.
