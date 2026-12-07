export interface DriveFileItem {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface DriveAboutInfo {
  emailAddress?: string;
  displayName?: string;
  usageBytes?: number;
  limitBytes?: number;
}

export interface KycDeepCamDriveBackupPayload {
  appName: string;
  version: string;
  exportedAt: string;
  appLanguage: string;
  selectedCountryCode: string;
  systemSettings: unknown;
  cryptoWallets: unknown;
  cryptoOrders: unknown;
  licenseKeys: unknown;
  faceProfiles: unknown;
  announcements: unknown;
  supportMessages: unknown;
  dailyVisits: unknown;
}

const DRIVE_API_BASE = "https://www.googleapis.com/drive/v3";
const DRIVE_UPLOAD_BASE = "https://www.googleapis.com/upload/drive/v3";
const BACKUP_FOLDER_NAME = "KYC DEEP CAM Backups";

async function parseDriveError(res: Response): Promise<string> {
  try {
    const data = await res.json();
    const msg = data?.error?.message;
    if (typeof msg === "string" && msg.trim()) {
      return msg;
    }
  } catch {
    // ignore JSON error
  }
  return `Google Drive request failed (${res.status})`;
}

export async function getDriveAboutInfo(accessToken: string): Promise<DriveAboutInfo> {
  const res = await fetch(
    `${DRIVE_API_BASE}/about?fields=user(displayName,emailAddress),storageQuota(usage,limit)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` }
    }
  );
  if (!res.ok) {
    throw new Error(await parseDriveError(res));
  }
  const data = await res.json();
  return {
    displayName: data?.user?.displayName,
    emailAddress: data?.user?.emailAddress,
    usageBytes: data?.storageQuota?.usage ? Number(data.storageQuota.usage) : undefined,
    limitBytes: data?.storageQuota?.limit ? Number(data.storageQuota.limit) : undefined
  };
}

export async function ensureAppBackupFolder(accessToken: string): Promise<string> {
  const q = encodeURIComponent(
    `name = '${BACKUP_FOLDER_NAME}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
  );
  const searchRes = await fetch(
    `${DRIVE_API_BASE}/files?q=${q}&fields=files(id,name)&pageSize=5`,
    {
      headers: { Authorization: `Bearer ${accessToken}` }
    }
  );
  if (!searchRes.ok) {
    throw new Error(await parseDriveError(searchRes));
  }
  const searchData = await searchRes.json();
  const existingId = searchData?.files?.[0]?.id;
  if (typeof existingId === "string" && existingId) {
    return existingId;
  }

  const createRes = await fetch(`${DRIVE_API_BASE}/files`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      name: BACKUP_FOLDER_NAME,
      mimeType: "application/vnd.google-apps.folder"
    })
  });
  if (!createRes.ok) {
    throw new Error(await parseDriveError(createRes));
  }
  const created = await createRes.json();
  return String(created.id);
}

export async function listDriveBackupFiles(accessToken: string): Promise<DriveFileItem[]> {
  const folderId = await ensureAppBackupFolder(accessToken);
  const q = encodeURIComponent(`'${folderId}' in parents and trashed = false`);
  const res = await fetch(
    `${DRIVE_API_BASE}/files?q=${q}&orderBy=modifiedTime desc&fields=files(id,name,mimeType,size,modifiedTime,webViewLink)&pageSize=30`,
    {
      headers: { Authorization: `Bearer ${accessToken}` }
    }
  );
  if (!res.ok) {
    throw new Error(await parseDriveError(res));
  }
  const data = await res.json();
  return Array.isArray(data?.files) ? data.files : [];
}

async function uploadMultipartToFolder(
  accessToken: string,
  folderId: string,
  fileName: string,
  mimeType: string,
  content: Blob
): Promise<DriveFileItem> {
  const metadata = {
    name: fileName,
    parents: [folderId]
  };
  const form = new FormData();
  form.append(
    "metadata",
    new Blob([JSON.stringify(metadata)], { type: "application/json" })
  );
  form.append("file", content, fileName);

  const res = await fetch(
    `${DRIVE_UPLOAD_BASE}/files?uploadType=multipart&fields=id,name,mimeType,size,modifiedTime,webViewLink`,
    {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form
    }
  );
  if (!res.ok) {
    throw new Error(await parseDriveError(res));
  }
  return await res.json();
}

export async function saveAppBackupToDrive(
  accessToken: string,
  payload: KycDeepCamDriveBackupPayload
): Promise<DriveFileItem> {
  const folderId = await ensureAppBackupFolder(accessToken);
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const fileName = `kyc-deep-cam-backup-${stamp}.json`;
  const jsonBlob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json"
  });
  return uploadMultipartToFolder(accessToken, folderId, fileName, "application/json", jsonBlob);
}

export async function uploadAssetFileToDrive(
  accessToken: string,
  file: File
): Promise<DriveFileItem> {
  const folderId = await ensureAppBackupFolder(accessToken);
  const mime = file.type || "application/octet-stream";
  return uploadMultipartToFolder(accessToken, folderId, file.name, mime, file);
}

export async function downloadDriveBackupJson(
  accessToken: string,
  fileId: string
): Promise<KycDeepCamDriveBackupPayload> {
  const res = await fetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!res.ok) {
    throw new Error(await parseDriveError(res));
  }
  return await res.json();
}

export async function deleteDriveFile(accessToken: string, fileId: string): Promise<void> {
  const res = await fetch(`${DRIVE_API_BASE}/files/${encodeURIComponent(fileId)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (!res.ok && res.status !== 204) {
    throw new Error(await parseDriveError(res));
  }
}

export function formatDriveBytes(bytes?: string | number): string {
  const num = typeof bytes === "string" ? Number(bytes) : bytes;
  if (!num || !Number.isFinite(num) || num <= 0) return "—";
  if (num < 1024) return `${num} B`;
  if (num < 1024 * 1024) return `${(num / 1024).toFixed(1)} KB`;
  if (num < 1024 * 1024 * 1024) return `${(num / (1024 * 1024)).toFixed(1)} MB`;
  return `${(num / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
