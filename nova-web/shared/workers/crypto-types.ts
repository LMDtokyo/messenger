export type CryptoRequest =
  | { type: "DERIVE_KEYS"; id: string; seedPhrase: string }
  | { type: "SIGN"; id: string; message: Uint8Array }
  | { type: "ENCRYPT"; id: string; plaintext: Uint8Array; recipientPubKey: Uint8Array }
  | { type: "DECRYPT"; id: string; ciphertext: Uint8Array; senderPubKey: Uint8Array }
  | { type: "COMPUTE_POW"; id: string; nonce: Uint8Array; difficulty: number }
  | { type: "GET_PUBLIC_KEY"; id: string }
  | { type: "CLEAR_KEYS"; id: string }
  | { type: "GENERATE_MNEMONIC"; id: string }
  | { type: "VALIDATE_MNEMONIC"; id: string; phrase: string }
  | { type: "WORD_SUGGESTIONS"; id: string; prefix: string; limit: number }
  | { type: "GENERATE_PREKEY_BUNDLE"; id: string }
  | { type: "X3DH_INITIATE"; id: string; theirIdentityKey: Uint8Array; theirSignedPrekey: Uint8Array; theirSignedPrekeySig: Uint8Array; theirOneTimePrekey?: Uint8Array }
  | { type: "X3DH_RESPOND"; id: string; theirIdentityKey: Uint8Array; theirEphemeralKey: Uint8Array; usedOneTimePrekeyId?: number }
  | { type: "SIGNAL_ENCRYPT"; id: string; sessionId: string; plaintext: Uint8Array }
  | { type: "SIGNAL_DECRYPT"; id: string; sessionId: string; header: Uint8Array; ciphertext: Uint8Array }
  | { type: "EXPORT_SESSION"; id: string; sessionId: string; exportKey: Uint8Array }
  | { type: "IMPORT_SESSION"; id: string; encryptedData: Uint8Array; importKey: Uint8Array }
  | { type: "LIST_SESSIONS"; id: string }
  | { type: "DELETE_SESSION"; id: string; sessionId: string }
  | { type: "ZKP_LOAD_PK"; id: string; pkBytes: Uint8Array }
  | { type: "ZKP_GENERATE_PROOF"; id: string; identitySecret: Uint8Array; epochId: bigint; counter: bigint; rateLimit: bigint }
  | { type: "ZKP_COMPUTE_NULLIFIER"; id: string; identitySecret: Uint8Array; epochId: bigint }
  | { type: "GENERATE_AVATAR"; id: string; fingerprint: string; size: number }
  | { type: "DERIVE_KEYS_SECURE"; id: string; seedBytes: Uint8Array }
  | { type: "INIT_SELF_SESSION"; id: string }
  | { type: "DRAIN_SKIPPED"; id: string; sessionId: string }
  | { type: "LOAD_SKIPPED"; id: string; sessionId: string; data: Uint8Array }
  | { type: "GENERATE_BOT_KEYPAIR"; id: string }
  | { type: "SRTP_PROTECT"; id: string; sessionKey: Uint8Array; packet: Uint8Array; ssrc: number }
  | { type: "SRTP_UNPROTECT"; id: string; sessionKey: Uint8Array; packet: Uint8Array };

export type CryptoResponse =
  | { type: "DERIVE_KEYS_RESULT"; id: string; publicKey: Uint8Array; fingerprint: string }
  | { type: "SIGN_RESULT"; id: string; signature: Uint8Array }
  | { type: "ENCRYPT_RESULT"; id: string; ciphertext: Uint8Array; nonce: Uint8Array }
  | { type: "DECRYPT_RESULT"; id: string; plaintext: Uint8Array }
  | { type: "POW_RESULT"; id: string; counter: number }
  | { type: "PUBLIC_KEY_RESULT"; id: string; publicKey: Uint8Array | null; fingerprint: string | null }
  | { type: "KEYS_CLEARED"; id: string }
  | { type: "MNEMONIC_RESULT"; id: string; phrase: string }
  | { type: "VALIDATE_RESULT"; id: string; valid: boolean }
  | { type: "SUGGESTIONS_RESULT"; id: string; words: string[] }
  | { type: "PREKEY_BUNDLE_RESULT"; id: string; bundle: PreKeyBundleJS }
  | { type: "X3DH_INIT_RESULT"; id: string; sessionId: string; ephemeralPub: Uint8Array; usedOneTimePrekey: boolean }
  | { type: "X3DH_RESPOND_RESULT"; id: string; sessionId: string }
  | { type: "SIGNAL_ENCRYPT_RESULT"; id: string; header: Uint8Array; ciphertext: Uint8Array }
  | { type: "SIGNAL_DECRYPT_RESULT"; id: string; plaintext: Uint8Array }
  | { type: "EXPORT_SESSION_RESULT"; id: string; data: Uint8Array }
  | { type: "IMPORT_SESSION_RESULT"; id: string; sessionId: string }
  | { type: "LIST_SESSIONS_RESULT"; id: string; sessionIds: string[] }
  | { type: "DELETE_SESSION_RESULT"; id: string; deleted: boolean }
  | { type: "ZKP_PK_LOADED"; id: string }
  | { type: "ZKP_PROOF_RESULT"; id: string; proofData: Uint8Array; nullifier: Uint8Array }
  | { type: "ZKP_NULLIFIER_RESULT"; id: string; nullifier: Uint8Array }
  | { type: "AVATAR_RESULT"; id: string; rgba: Uint8Array }
  | { type: "SELF_SESSION_RESULT"; id: string; sessionId: string }
  | { type: "DRAIN_SKIPPED_RESULT"; id: string; data: Uint8Array }
  | { type: "SKIPPED_LOADED"; id: string }
  | { type: "BOT_KEYPAIR_RESULT"; id: string; publicKey: Uint8Array; secretKey: Uint8Array }
  | { type: "SRTP_PROTECT_RESULT"; id: string; protected: Uint8Array }
  | { type: "SRTP_UNPROTECT_RESULT"; id: string; plaintext: Uint8Array }
  | { type: "ERROR"; id: string; error: string };

export interface SignedPreKeyJS {
  keyId: number;
  publicKey: Uint8Array;
  signature: Uint8Array;
}

export interface OneTimePreKeyJS {
  keyId: number;
  publicKey: Uint8Array;
}

export interface PreKeyBundleJS {
  identityKey: Uint8Array;
  signedPrekey: SignedPreKeyJS;
  oneTimePrekeys: OneTimePreKeyJS[];
}
