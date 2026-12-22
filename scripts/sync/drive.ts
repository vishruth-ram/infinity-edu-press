import { createSign } from "node:crypto";

// The few Google Drive calls the sync needs, signed in as a service account.

export const FOLDER = "application/vnd.google-apps.folder";

export type DriveFile = { id: string; name: string; mimeType: string; modifiedTime: string; parents: string[] };
export type Drive = {
  list(folderId: string): Promise<DriveFile[]>;
  download(id: string): Promise<Uint8Array>;
};

const API = "https://www.googleapis.com/drive/v3/files";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

const base64url = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

const signedRequest = (email: string, privateKey: string, now: number): string => {
  const unsigned = `${base64url({ alg: "RS256", typ: "JWT" })}.${base64url({
    iss: email,
    scope: "https://www.googleapis.com/auth/drive.readonly",
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3600,
  })}`;
  return `${unsigned}.${createSign("RSA-SHA256").update(unsigned).sign(privateKey, "base64url")}`;
};

export const googleDrive = (serviceAccountJson: string, fetcher: typeof fetch = fetch): Drive => {
  const account = JSON.parse(serviceAccountJson) as { client_email: string; private_key: string };
  let token: Promise<string> | null = null;

  const signIn = async (): Promise<string> => {
    const response = await fetcher(TOKEN_URL, {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
        assertion: signedRequest(account.client_email, account.private_key, Math.floor(Date.now() / 1000)),
      }),
    });
    if (!response.ok) throw new Error(`Google sign-in failed (${response.status})`);
    return ((await response.json()) as { access_token: string }).access_token;
  };

  const get = async (url: string): Promise<Response> => {
    token ??= signIn();
    const response = await fetcher(url, { headers: { authorization: `Bearer ${await token}` } });
    if (!response.ok) throw new Error(`Drive request failed (${response.status})`);
    return response;
  };

  return {
    async list(folderId) {
      const files: DriveFile[] = [];
      let pageToken: string | undefined;
      do {
        const query = new URLSearchParams({
          q: `'${folderId}' in parents and trashed = false`,
          fields: "nextPageToken,files(id,name,mimeType,modifiedTime,parents)",
          pageSize: "1000",
          supportsAllDrives: "true",
          includeItemsFromAllDrives: "true",
          ...(pageToken && { pageToken }),
        });
        const page = (await (await get(`${API}?${query}`)).json()) as { files?: DriveFile[]; nextPageToken?: string };
        files.push(...(page.files ?? []));
        pageToken = page.nextPageToken;
      } while (pageToken);
      return files;
    },
    async download(id) {
      const response = await get(`${API}/${encodeURIComponent(id)}?alt=media&supportsAllDrives=true`);
      return new Uint8Array(await response.arrayBuffer());
    },
  };
};
