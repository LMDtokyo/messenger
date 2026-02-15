package apigateway

import (
	"encoding/base64"
	"encoding/json"
	"net/http"

	keypb "github.com/novamsg/backend/api/proto/keys"
)

func (g *Gateway) handleKeyUpload(w http.ResponseWriter, r *http.Request) {
	var req struct {
		UserFingerprint string   `json:"userFingerprint"`
		IdentityKey     string   `json:"identityKey"`
		SignedPreKey    string   `json:"signedPreKey"`
		PreKeySignature string   `json:"preKeySignature"`
		PreKeyID        uint64   `json:"preKeyId"`
		OneTimePreKeys []string `json:"oneTimePreKeys"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	identityKey, _ := base64.StdEncoding.DecodeString(req.IdentityKey)
	signedKey, _ := base64.StdEncoding.DecodeString(req.SignedPreKey)
	sig, _ := base64.StdEncoding.DecodeString(req.PreKeySignature)

	otpKeys := make([][]byte, 0, len(req.OneTimePreKeys))
	for _, k := range req.OneTimePreKeys {
		decoded, _ := base64.StdEncoding.DecodeString(k)
		otpKeys = append(otpKeys, decoded)
	}

	_, err := g.keys.UploadBundle(grpcCtx(r), &keypb.UploadBundleRequest{
		UserFingerprint: req.UserFingerprint,
		Bundle: &keypb.PreKeyBundle{
			IdentityKey: identityKey,
			SignedPreKey: &keypb.SignedPreKey{
				Key:       signedKey,
				Signature: sig,
				KeyId:     req.PreKeyID,
			},
			OneTimePreKeys: otpKeys,
		},
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (g *Gateway) handleKeyGet(w http.ResponseWriter, r *http.Request) {
	userID := r.PathValue("userId")

	resp, err := g.keys.GetBundle(grpcCtx(r), &keypb.GetBundleRequest{
		UserFingerprint: userID,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	result := map[string]any{
		"identityKey": base64.StdEncoding.EncodeToString(resp.IdentityKey),
	}

	if resp.SignedPreKey != nil {
		result["signedPreKey"] = base64.StdEncoding.EncodeToString(resp.SignedPreKey.Key)
		result["preKeySignature"] = base64.StdEncoding.EncodeToString(resp.SignedPreKey.Signature)
		result["preKeyId"] = resp.SignedPreKey.KeyId
	}

	if resp.OneTimePreKey != nil {
		result["oneTimePreKey"] = base64.StdEncoding.EncodeToString(resp.OneTimePreKey)
	}

	writeJSON(w, http.StatusOK, result)
}
