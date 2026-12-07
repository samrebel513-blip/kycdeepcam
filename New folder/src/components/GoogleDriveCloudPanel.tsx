import { useState, useEffect, useRef, useCallback } from "react";
import {
  HardDrive,
  Upload,
  RefreshCw,
  Trash2,
  RotateCcw,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  Music,
  FileJson,
  File as FileIcon,
  CloudUpload,
  ShieldAlert,
  Loader2
} from "lucide-react";
import {
  DriveAboutInfo,
  DriveFileItem,
  KycDeepCamDriveBackupPayload,
  deleteDriveFile,
  downloadDriveBackupJson,
  formatDriveBytes,
  getDriveAboutInfo,
  listDriveBackupFiles,
  saveAppBackupToDrive,
  uploadAssetFileToDrive
} from "../services/googleDrive";

interface GoogleDriveCloudPanelProps {
  driveAccessToken: string | null;
  isConnectingDrive: boolean;
  onConnectDrive: () => Promise<void>;
  onTokenExpired: () => void;
  onBuildBackupPayload: () => KycDeepCamDriveBackupPayload;
  onRestoreBackupPayload: (payload: KycDeepCamDriveBackupPayload) => void;
}

type PendingAction =
  | { type: "delete"; file: DriveFileItem }
  | { type: "restore"; file: DriveFileItem }
  | null;

export default function GoogleDriveCloudPanel({
  driveAccessToken,
  isConnectingDrive,
  onConnectDrive,
  onTokenExpired,
  onBuildBackupPayload,
  onRestoreBackupPayload
}: GoogleDriveCloudPanelProps) {
  const [about, setAbout] = useState<DriveAboutInfo | null>(null);
  const [files, setFiles] = useState<DriveFileItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSavingBackup, setIsSavingBackup] = useState(false);
  const [isUploadingAsset, setIsUploadingAsset] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);
  const assetInputRef = useRef<HTMLInputElement>(null);

  const loadDriveData = useCallback(async () => {
    if (!driveAccessToken) return;
    setIsLoading(true);
    try {
      const [aboutData, fileList] = await Promise.all([
        getDriveAboutInfo(driveAccessToken),
        listDriveBackupFiles(driveAccessToken)
      ]);
      setAbout(aboutData);
      setFiles(fileList);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load Google Drive files.";
      if (msg.toLowerCase().includes("invalid credentials") || msg.includes("401")) {
        onTokenExpired();
      }
      setStatusMessage({ text: msg, type: "error" });
    } finally {
      setIsLoading(false);
    }
  }, [driveAccessToken, onTokenExpired]);

  useEffect(() => {
    if (driveAccessToken) {
      loadDriveData();
    } else {
      setAbout(null);
      setFiles([]);
    }
  }, [driveAccessToken, loadDriveData]);

  const handleSaveBackup = async () => {
    if (!driveAccessToken || isSavingBackup) return;
    setIsSavingBackup(true);
    setStatusMessage(null);
    try {
      const payload = onBuildBackupPayload();
      const created = await saveAppBackupToDrive(driveAccessToken, payload);
      setFiles((prev) => [created, ...prev.filter((f) => f.id !== created.id)]);
      setStatusMessage({
        text: `Full app backup "${created.name}" saved to Google Drive.`,
        type: "success"
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to save backup to Google Drive.";
      setStatusMessage({ text: msg, type: "error" });
    } finally {
      setIsSavingBackup(false);
    }
  };

  const handleUploadAsset = async (file: File) => {
    if (!driveAccessToken || isUploadingAsset) return;
    setIsUploadingAsset(true);
    setStatusMessage(null);
    try {
      const created = await uploadAssetFileToDrive(driveAccessToken, file);
      setFiles((prev) => [created, ...prev.filter((f) => f.id !== created.id)]);
      setStatusMessage({
        text: `"${created.name}" uploaded to KYC DEEP CAM Backups in Google Drive.`,
        type: "success"
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unable to upload file to Google Drive.";
      setStatusMessage({ text: msg, type: "error" });
    } finally {
      setIsUploadingAsset(false);
    }
  };

  const handleConfirmPendingAction = async () => {
    if (!pendingAction || !driveAccessToken || isMutating) return;
    setIsMutating(true);
    setStatusMessage(null);
    try {
      if (pendingAction.type === "delete") {
        await deleteDriveFile(driveAccessToken, pendingAction.file.id);
        setFiles((prev) => prev.filter((f) => f.id !== pendingAction.file.id));
        setStatusMessage({
          text: `"${pendingAction.file.name}" deleted from Google Drive.`,
          type: "success"
        });
      } else if (pendingAction.type === "restore") {
        const parsed = await downloadDriveBackupJson(driveAccessToken, pendingAction.file.id);
        onRestoreBackupPayload(parsed);
        setStatusMessage({
          text: `App data restored from "${pendingAction.file.name}".`,
          type: "success"
        });
      }
      setPendingAction(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Drive operation failed.";
      setStatusMessage({ text: msg, type: "error" });
    } finally {
      setIsMutating(false);
    }
  };

  if (!driveAccessToken) {
    return (
      <div className="space-y-4">
        <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/90 space-y-2.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
              <HardDrive className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-slate-900">
                Google Drive Cloud Backup &amp; Media Storage
              </h4>
              <p className="text-[11px] text-slate-500 font-medium">
                Save all app data, audio/media assets, wallets, licenses, and settings directly to your Google Drive.
              </p>
            </div>
          </div>

          <ul className="text-[11px] text-slate-600 space-y-1 pl-1">
            <li>• Auto-creates a dedicated &ldquo;KYC DEEP CAM Backups&rdquo; folder in your Drive</li>
            <li>• Back up &amp; restore full app configuration, wallets, QR scanners, and license keys</li>
            <li>• Upload audio clips, media files, screenshots, or APK packages safely</li>
          </ul>
        </div>

        <div className="flex justify-center pt-1">
          <button
            type="button"
            onClick={onConnectDrive}
            disabled={isConnectingDrive}
            className="gsi-material-button inline-flex items-center justify-center gap-3 px-5 py-2.5 rounded-full bg-white hover:bg-slate-50 border border-slate-300 shadow-sm text-slate-800 text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
          >
            <div className="gsi-material-button-icon w-5 h-5 shrink-0">
              <svg
                version="1.1"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 48 48"
                style={{ display: "block" }}
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
                <path fill="none" d="M0 0h48v48H0z" />
              </svg>
            </div>
            <span className="gsi-material-button-contents">
              {isConnectingDrive ? "Connecting Google Drive..." : "Sign in with Google"}
            </span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3.5 relative">
      {/* Connected Drive Header */}
      <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200/90 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <CheckCircle2 className="w-4.5 h-4.5 text-emerald-600 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-extrabold text-emerald-900 truncate">
              Connected: {about?.emailAddress || "Google Drive Ready"}
            </div>
            <div className="text-[10.5px] text-emerald-700 font-medium">
              Folder: KYC DEEP CAM Backups
              {about?.usageBytes !== undefined && about?.limitBytes !== undefined
                ? ` • ${formatDriveBytes(about.usageBytes)} / ${formatDriveBytes(about.limitBytes)} used`
                : ""}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={loadDriveData}
          disabled={isLoading}
          className="px-2.5 py-1 rounded-lg bg-white hover:bg-emerald-100/70 border border-emerald-200 text-emerald-800 text-[10.5px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
        >
          <RefreshCw className={`w-3 h-3 ${isLoading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Primary Backup & Upload Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          type="button"
          onClick={handleSaveBackup}
          disabled={isSavingBackup}
          className="py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#0284c7] to-[#2563eb] hover:brightness-110 disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition-all"
        >
          {isSavingBackup ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <CloudUpload className="w-4 h-4" />
          )}
          <span>{isSavingBackup ? "Saving to Drive..." : "Save Full App Backup"}</span>
        </button>

        <div>
          <input
            ref={assetInputRef}
            type="file"
            accept="audio/*,video/*,image/*,.json,.apk,.zip,.pdf,.txt"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) handleUploadAsset(file);
            }}
          />
          <button
            type="button"
            onClick={() => assetInputRef.current?.click()}
            disabled={isUploadingAsset}
            className="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition-all"
          >
            {isUploadingAsset ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Upload className="w-4 h-4" />
            )}
            <span>{isUploadingAsset ? "Uploading File..." : "Upload Audio / Media / APK"}</span>
          </button>
        </div>
      </div>

      {statusMessage && (
        <div
          className={`px-3 py-2 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 ${
            statusMessage.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-700"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          {statusMessage.type === "success" ? (
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="break-words">{statusMessage.text}</span>
        </div>
      )}

      {/* Saved Files in Google Drive */}
      <div className="space-y-2 max-h-[240px] overflow-y-auto pr-0.5">
        {isLoading && files.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400 font-medium">
            Loading Google Drive files...
          </div>
        ) : files.length === 0 ? (
          <div className="py-6 px-3 rounded-xl bg-slate-50 border border-slate-200/80 text-center text-[11px] text-slate-500 font-medium">
            No files saved in &ldquo;KYC DEEP CAM Backups&rdquo; yet. Click &ldquo;Save Full App Backup&rdquo; or upload audio/media above.
          </div>
        ) : (
          files.map((file) => {
            const isJson = file.mimeType === "application/json" || file.name.endsWith(".json");
            const isAudio = file.mimeType.startsWith("audio/");
            return (
              <div
                key={file.id}
                className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-blue-600 shrink-0">
                    {isAudio ? (
                      <Music className="w-3.5 h-3.5 text-purple-600" />
                    ) : isJson ? (
                      <FileJson className="w-3.5 h-3.5 text-blue-600" />
                    ) : (
                      <FileIcon className="w-3.5 h-3.5 text-slate-600" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-900 truncate">
                      {file.name}
                    </div>
                    <div className="text-[9.5px] text-slate-500">
                      {formatDriveBytes(file.size)}
                      {file.modifiedTime
                        ? ` • ${new Date(file.modifiedTime).toLocaleDateString()}`
                        : ""}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  {isJson && (
                    <button
                      type="button"
                      onClick={() => setPendingAction({ type: "restore", file })}
                      className="px-2 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                      title="Restore app data from this Drive backup"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Restore</span>
                    </button>
                  )}
                  {file.webViewLink && (
                    <a
                      href={file.webViewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-600"
                      title="Open in Google Drive"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  <button
                    type="button"
                    onClick={() => setPendingAction({ type: "delete", file })}
                    className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-600 cursor-pointer"
                    title="Delete from Google Drive"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Explicit Confirmation Modal for Mutating / Destructive Operations */}
      {pendingAction && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center z-[10050] p-4">
          <div className="w-full max-w-[360px] bg-white rounded-2xl border border-slate-200 shadow-2xl p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                  pendingAction.type === "delete"
                    ? "bg-red-50 text-red-600"
                    : "bg-blue-50 text-blue-600"
                }`}
              >
                <ShieldAlert className="w-4.5 h-4.5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-xs font-extrabold text-slate-900">
                  {pendingAction.type === "delete"
                    ? "Delete File from Google Drive?"
                    : "Restore Backup from Google Drive?"}
                </h4>
                <p className="text-[11px] text-slate-600 leading-snug">
                  {pendingAction.type === "delete"
                    ? `Are you sure you want to permanently delete "${pendingAction.file.name}" from your Google Drive? This action cannot be undone.`
                    : `Restoring "${pendingAction.file.name}" will overwrite your current local app settings, wallets, orders, and configuration.`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                disabled={isMutating}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmPendingAction}
                disabled={isMutating}
                className={`px-3.5 py-1.5 rounded-xl text-white text-xs font-bold cursor-pointer inline-flex items-center gap-1.5 ${
                  pendingAction.type === "delete"
                    ? "bg-red-600 hover:bg-red-700"
                    : "bg-blue-600 hover:bg-blue-700"
                }`}
              >
                {isMutating && <Loader2 className="w-3 h-3 animate-spin" />}
                <span>
                  {pendingAction.type === "delete" ? "Confirm Delete" : "Confirm Restore"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
