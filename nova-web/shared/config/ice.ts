const TURN_URL = process.env.NEXT_PUBLIC_TURN_URL ?? "koto.run";
const TURN_USER = process.env.NEXT_PUBLIC_TURN_USER ?? "";
const TURN_CRED = process.env.NEXT_PUBLIC_TURN_CRED ?? "";

export const ICE_SERVERS: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  ...(TURN_USER && TURN_CRED
    ? [
        {
          urls: [
            `turn:${TURN_URL}:3478`,
            `turn:${TURN_URL}:3478?transport=tcp`,
            `turns:${TURN_URL}:5349?transport=tcp`,
          ],
          username: TURN_USER,
          credential: TURN_CRED,
        },
      ]
    : []),
];
