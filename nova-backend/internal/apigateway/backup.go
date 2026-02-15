package apigateway

import (
	"encoding/json"
	"net/http"

	backuppb "github.com/novamsg/backend/api/proto/backup"
)

func (g *Gateway) handleBackupUpload(w http.ResponseWriter, r *http.Request) {
	var req struct {
		OwnerFingerprint string `json:"ownerFingerprint"`
		SizeBytes        int64  `json:"sizeBytes"`
		ChecksumSHA256   string `json:"checksumSha256"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	resp, err := g.backup.RequestUpload(grpcCtx(r), &backuppb.BackupUploadReq{
		OwnerFingerprint: req.OwnerFingerprint,
		SizeBytes:        req.SizeBytes,
		ChecksumSha256:   req.ChecksumSHA256,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"backupId":  resp.BackupId,
		"uploadUrl": resp.UploadUrl,
	})
}

func (g *Gateway) handleBackupConfirm(w http.ResponseWriter, r *http.Request) {
	var req struct {
		BackupID         string `json:"backupId"`
		OwnerFingerprint string `json:"ownerFingerprint"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	resp, err := g.backup.ConfirmUpload(grpcCtx(r), &backuppb.BackupConfirmReq{
		BackupId:         req.BackupID,
		OwnerFingerprint: req.OwnerFingerprint,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"backup": map[string]any{
			"backupId":  resp.Backup.BackupId,
			"sizeBytes": resp.Backup.SizeBytes,
			"createdAt": resp.Backup.CreatedAt,
			"version":   resp.Backup.Version,
		},
	})
}

func (g *Gateway) handleBackupLatest(w http.ResponseWriter, r *http.Request) {
	fp := r.URL.Query().Get("fingerprint")
	if fp == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "fingerprint is required"})
		return
	}

	resp, err := g.backup.GetLatest(grpcCtx(r), &backuppb.GetLatestReq{
		OwnerFingerprint: fp,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"backupId":       resp.Backup.BackupId,
		"sizeBytes":      resp.Backup.SizeBytes,
		"checksumSha256": resp.Backup.ChecksumSha256,
		"version":        resp.Backup.Version,
		"createdAt":      resp.Backup.CreatedAt,
	})
}

func (g *Gateway) handleBackupDownload(w http.ResponseWriter, r *http.Request) {
	fp := r.URL.Query().Get("fingerprint")
	if fp == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "fingerprint is required"})
		return
	}

	resp, err := g.backup.RequestDownload(grpcCtx(r), &backuppb.BackupDownloadReq{
		OwnerFingerprint: fp,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{"downloadUrl": resp.DownloadUrl})
}

func (g *Gateway) handleBackupDelete(w http.ResponseWriter, r *http.Request) {
	var req struct {
		OwnerFingerprint string `json:"ownerFingerprint"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	_, err := g.backup.DeleteBackup(grpcCtx(r), &backuppb.DeleteBackupReq{
		OwnerFingerprint: req.OwnerFingerprint,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}
