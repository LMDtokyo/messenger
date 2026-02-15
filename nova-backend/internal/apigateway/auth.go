package apigateway

import (
	"encoding/base64"
	"encoding/json"
	"net/http"

	pb "github.com/novamsg/backend/api/proto/auth"
)

type registerReq struct {
	KeyBundle struct {
		IdentityKey  string `json:"identityKey"`
		SignedPreKey struct {
			Key       string `json:"key"`
			Signature string `json:"signature"`
			KeyID     uint64 `json:"keyId"`
		} `json:"signedPreKey"`
		OneTimePreKeys []string `json:"oneTimePreKeys"`
	} `json:"keyBundle"`
	ProofOfWork struct {
		Algorithm  string `json:"algorithm"`
		Nonce      string `json:"nonce"`
		Counter    uint64 `json:"counter"`
		Difficulty uint32 `json:"difficulty"`
	} `json:"proofOfWork"`
	Device deviceReq `json:"device"`
}

type deviceReq struct {
	DeviceID   string `json:"deviceId"`
	DeviceName string `json:"deviceName"`
}

type authResp struct {
	Tokens tokenPairResp `json:"tokens"`
	UserID string        `json:"userId"`
}

type tokenPairResp struct {
	AccessToken  string `json:"accessToken"`
	RefreshToken string `json:"refreshToken"`
	ExpiresAt    int64  `json:"expiresAt"`
}

func (g *Gateway) handleRegister(w http.ResponseWriter, r *http.Request) {
	var req registerReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	identityKey, _ := base64.StdEncoding.DecodeString(req.KeyBundle.IdentityKey)
	spkKey, _ := base64.StdEncoding.DecodeString(req.KeyBundle.SignedPreKey.Key)
	spkSig, _ := base64.StdEncoding.DecodeString(req.KeyBundle.SignedPreKey.Signature)
	powNonce, _ := base64.StdEncoding.DecodeString(req.ProofOfWork.Nonce)

	var otpks [][]byte
	for _, k := range req.KeyBundle.OneTimePreKeys {
		decoded, _ := base64.StdEncoding.DecodeString(k)
		otpks = append(otpks, decoded)
	}

	resp, err := g.auth.RegisterDevice(grpcCtx(r), &pb.RegisterDeviceRequest{
		KeyBundle: &pb.PublicKeyBundle{
			IdentityKey: identityKey,
			SignedPreKey: &pb.SignedPreKey{
				Key:       spkKey,
				Signature: spkSig,
				KeyId:     req.KeyBundle.SignedPreKey.KeyID,
			},
			OneTimePreKeys: otpks,
		},
		ProofOfWork: &pb.ProofOfWork{
			Algorithm:  req.ProofOfWork.Algorithm,
			Nonce:      powNonce,
			Counter:    req.ProofOfWork.Counter,
			Difficulty: req.ProofOfWork.Difficulty,
		},
		Device: &pb.DeviceInfo{
			DeviceId:   req.Device.DeviceID,
			DeviceName: req.Device.DeviceName,
		},
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	setSessionCookie(w, resp.Tokens.AccessToken)
	setRefreshCookie(w, resp.Tokens.RefreshToken)
	writeJSON(w, http.StatusOK, authResp{
		Tokens: toTokenPair(resp.Tokens),
		UserID: resp.UserId,
	})
}

func (g *Gateway) handleChallenge(w http.ResponseWriter, r *http.Request) {
	var req struct {
		IdentityKey string `json:"identityKey"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	identityKey, _ := base64.StdEncoding.DecodeString(req.IdentityKey)

	resp, err := g.auth.GetChallenge(grpcCtx(r), &pb.GetChallengeRequest{
		IdentityKey: identityKey,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"nonce":     base64.StdEncoding.EncodeToString(resp.Nonce),
		"expiresAt": resp.ExpiresAt,
	})
}

func (g *Gateway) handleVerify(w http.ResponseWriter, r *http.Request) {
	var req struct {
		IdentityKey string    `json:"identityKey"`
		Nonce       string    `json:"nonce"`
		Signature   string    `json:"signature"`
		Device      deviceReq `json:"device"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	identityKey, _ := base64.StdEncoding.DecodeString(req.IdentityKey)
	nonce, _ := base64.StdEncoding.DecodeString(req.Nonce)
	signature, _ := base64.StdEncoding.DecodeString(req.Signature)

	resp, err := g.auth.VerifySignature(grpcCtx(r), &pb.VerifySignatureRequest{
		IdentityKey: identityKey,
		Nonce:       nonce,
		Signature:   signature,
		Device: &pb.DeviceInfo{
			DeviceId:   req.Device.DeviceID,
			DeviceName: req.Device.DeviceName,
		},
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	setSessionCookie(w, resp.Tokens.AccessToken)
	setRefreshCookie(w, resp.Tokens.RefreshToken)
	writeJSON(w, http.StatusOK, authResp{
		Tokens: toTokenPair(resp.Tokens),
		UserID: resp.UserId,
	})
}

func (g *Gateway) handleRefresh(w http.ResponseWriter, r *http.Request) {
	var req struct {
		RefreshToken string `json:"refreshToken"`
	}
	json.NewDecoder(r.Body).Decode(&req)

	rt := req.RefreshToken
	if rt == "" {
		if c, err := r.Cookie("nova-refresh"); err == nil && c.Value != "" {
			rt = c.Value
		}
	}
	if rt == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "refresh token required"})
		return
	}

	resp, err := g.auth.RefreshToken(grpcCtx(r), &pb.RefreshTokenRequest{
		RefreshToken: rt,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	setSessionCookie(w, resp.Tokens.AccessToken)
	setRefreshCookie(w, resp.Tokens.RefreshToken)
	writeJSON(w, http.StatusOK, toTokenPair(resp.Tokens))
}

func (g *Gateway) handleClearSessionCookie(w http.ResponseWriter, r *http.Request) {
	clearSessionCookie(w)
	clearRefreshCookie(w)
	writeJSON(w, http.StatusOK, map[string]string{"status": "cleared"})
}

func (g *Gateway) handleDeleteAccount(w http.ResponseWriter, r *http.Request) {
	var req struct {
		IdentityKey string `json:"identityKey"`
		Nonce       string `json:"nonce"`
		Signature   string `json:"signature"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	identityKey, _ := base64.StdEncoding.DecodeString(req.IdentityKey)
	nonce, _ := base64.StdEncoding.DecodeString(req.Nonce)
	signature, _ := base64.StdEncoding.DecodeString(req.Signature)

	_, err := g.auth.DeleteAccount(grpcCtx(r), &pb.DeleteAccountRequest{
		IdentityKey: identityKey,
		Nonce:       nonce,
		Signature:   signature,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

func (g *Gateway) handleListSessions(w http.ResponseWriter, r *http.Request) {
	resp, err := g.auth.ListSessions(grpcCtx(r), &pb.ListSessionsRequest{})
	if err != nil {
		writeErr(w, err)
		return
	}

	type sessionEntry struct {
		DeviceID    string `json:"deviceId"`
		DeviceName  string `json:"deviceName"`
		ConnectedAt int64  `json:"connectedAt"`
		Current     bool   `json:"current"`
	}

	sessions := make([]sessionEntry, len(resp.Sessions))
	for i, s := range resp.Sessions {
		sessions[i] = sessionEntry{
			DeviceID:    s.DeviceId,
			DeviceName:  s.DeviceName,
			ConnectedAt: s.ConnectedAt,
			Current:     s.Current,
		}
	}

	writeJSON(w, http.StatusOK, map[string]any{"sessions": sessions})
}

func (g *Gateway) handleRevokeSession(w http.ResponseWriter, r *http.Request) {
	var req struct {
		DeviceID string `json:"deviceId"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	_, err := g.auth.RevokeDevice(grpcCtx(r), &pb.RevokeDeviceRequest{
		DeviceId: req.DeviceID,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "revoked"})
}

func toTokenPair(t *pb.TokenPair) tokenPairResp {
	return tokenPairResp{
		AccessToken:  t.AccessToken,
		RefreshToken: t.RefreshToken,
		ExpiresAt:    t.ExpiresAt,
	}
}
