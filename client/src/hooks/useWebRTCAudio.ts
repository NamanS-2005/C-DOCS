import { useEffect, useRef, useState, useCallback } from 'react';
import { HocuspocusProvider } from '@hocuspocus/provider';

/**
 * WebRTC-based spatial audio hook.
 *
 * Uses Hocuspocus `sendStateless` for signaling (offer / answer / ICE).
 * Each peer pair gets one RTCPeerConnection with a GainNode that the
 * AudioSpatial component adjusts based on cursor proximity.
 */

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

interface PeerState {
  pc: RTCPeerConnection;
  gainNode: GainNode;
  sourceNode: MediaStreamAudioSourceNode | null;
}

export function useWebRTCAudio(provider: HocuspocusProvider | null) {
  const [isMicOn, setIsMicOn] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [micLevel, setMicLevel] = useState(0);

  const localStreamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef<Map<number, PeerState>>(new Map());
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animFrameRef = useRef<number>(0);

  // Keep stable refs so callbacks see latest values
  const providerRef = useRef(provider);
  const isMicOnRef = useRef(isMicOn);
  const isMutedRef = useRef(isMuted);

  useEffect(() => { providerRef.current = provider; }, [provider]);
  useEffect(() => { isMicOnRef.current = isMicOn; }, [isMicOn]);
  useEffect(() => { isMutedRef.current = isMuted; }, [isMuted]);

  // ---------- helpers ----------

  function getAudioCtx(): AudioContext {
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new AudioContext();
    }
    return audioCtxRef.current;
  }

  function sendSignal(type: string, to: number, data: any) {
    const p = providerRef.current;
    if (!p?.awareness) return;
    try {
      p.sendStateless(JSON.stringify({
        _rtc: true,
        type,
        from: p.awareness.clientID,
        to,
        data,
      }));
    } catch (e) {
      console.warn('[WebRTC] sendSignal error', e);
    }
  }

  function cleanupPeer(id: number) {
    const peer = peersRef.current.get(id);
    if (peer) {
      try { peer.sourceNode?.disconnect(); } catch {}
      try { peer.gainNode.disconnect(); } catch {}
      try { peer.pc.close(); } catch {}
      peersRef.current.delete(id);
    }
  }

  function createPeer(remoteId: number): PeerState {
    // Clean up any existing connection first
    if (peersRef.current.has(remoteId)) cleanupPeer(remoteId);

    const audioCtx = getAudioCtx();
    const gainNode = audioCtx.createGain();
    gainNode.gain.value = isMutedRef.current ? 0 : 1;
    gainNode.connect(audioCtx.destination);

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });

    const state: PeerState = { pc, gainNode, sourceNode: null };

    pc.ontrack = (event) => {
      console.log('[WebRTC] Received remote audio from peer', remoteId);
      const stream = event.streams[0] || new MediaStream([event.track]);
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const src = audioCtx.createMediaStreamSource(stream);
      src.connect(gainNode);
      state.sourceNode = src;
    };

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        sendSignal('ice', remoteId, event.candidate.toJSON());
      }
    };

    pc.oniceconnectionstatechange = () => {
      const s = pc.iceConnectionState;
      console.log(`[WebRTC] ICE state (peer ${remoteId}): ${s}`);
      if (s === 'failed' || s === 'closed') {
        cleanupPeer(remoteId);
      }
    };

    // Attach local audio tracks so the remote side can hear us
    const stream = localStreamRef.current;
    if (stream) {
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
    }

    peersRef.current.set(remoteId, state);
    return state;
  }

  // ---------- signaling ----------

  async function handleOffer(fromId: number, offer: RTCSessionDescriptionInit) {
    const peer = createPeer(fromId);
    await peer.pc.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await peer.pc.createAnswer();
    await peer.pc.setLocalDescription(answer);
    sendSignal('answer', fromId, answer);
  }

  async function handleAnswer(fromId: number, answer: RTCSessionDescriptionInit) {
    const peer = peersRef.current.get(fromId);
    if (peer) await peer.pc.setRemoteDescription(new RTCSessionDescription(answer));
  }

  async function handleIce(fromId: number, candidate: RTCIceCandidateInit) {
    const peer = peersRef.current.get(fromId);
    if (peer) {
      try { await peer.pc.addIceCandidate(new RTCIceCandidate(candidate)); } catch {}
    }
  }

  // Listen for signaling messages relayed through Hocuspocus
  useEffect(() => {
    if (!provider) return;

    const handler = ({ payload }: { payload: string }) => {
      try {
        const msg = JSON.parse(payload);
        if (!msg._rtc) return;
        if (!provider.awareness) return;
        if (msg.to !== provider.awareness.clientID) return;

        const fromId = msg.from as number;
        switch (msg.type) {
          case 'offer':  handleOffer(fromId, msg.data);  break;
          case 'answer': handleAnswer(fromId, msg.data); break;
          case 'ice':    handleIce(fromId, msg.data);    break;
        }
      } catch { /* non-RTC message, ignore */ }
    };

    provider.on('stateless', handler);
    return () => { provider.off('stateless', handler); };
  }, [provider]);

  // ---------- peer discovery ----------

  // When both sides have audioReady, the higher clientID initiates the call
  useEffect(() => {
    if (!provider?.awareness || !isMicOn) return;

    function checkPeers() {
      const p = providerRef.current;
      if (!p?.awareness || !isMicOnRef.current) return;
      const myId = p.awareness.clientID;
      const states = p.awareness.getStates();

      states.forEach((state, clientId) => {
        if (clientId === myId) return;
        if (!state.audioReady) return;
        if (peersRef.current.has(clientId)) return;

        // Deterministic: higher ID sends the offer
        if (myId > clientId) initiate(clientId);
      });
    }

    async function initiate(remoteId: number) {
      const peer = createPeer(remoteId);
      const offer = await peer.pc.createOffer();
      await peer.pc.setLocalDescription(offer);
      sendSignal('offer', remoteId, offer);
    }

    (provider.awareness as any).on('change', checkPeers);
    const interval = setInterval(checkPeers, 2000);
    checkPeers();

    return () => {
      (provider.awareness as any)?.off('change', checkPeers);
      clearInterval(interval);
    };
  }, [provider, isMicOn]);

  // ---------- mic toggle ----------

  const toggleMic = useCallback(async () => {
    if (isMicOnRef.current) {
      // Turn off
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
      analyserRef.current = null;
      cancelAnimationFrame(animFrameRef.current);
      setIsMicOn(false);
      setMicLevel(0);

      providerRef.current?.awareness?.setLocalStateField('audioReady', false);
      providerRef.current?.awareness?.setLocalStateField('speaking', false);

      peersRef.current.forEach((_, id) => cleanupPeer(id));
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        localStreamRef.current = stream;
        setIsMicOn(true);

        providerRef.current?.awareness?.setLocalStateField('audioReady', true);

        // Mic-level analyser for the activity indicator
        const audioCtx = getAudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        analyserRef.current = analyser;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        function tick() {
          if (!analyserRef.current) return;
          analyserRef.current.getByteFrequencyData(dataArray);
          const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
          const level = Math.min(1, avg / 128);
          setMicLevel(level);

          providerRef.current?.awareness?.setLocalStateField('speaking', level > 0.05);
          animFrameRef.current = requestAnimationFrame(tick);
        }
        tick();
      } catch (err) {
        console.error('Microphone access denied:', err);
      }
    }
  }, []);

  // ---------- spatial volume ----------

  const setPeerVolume = useCallback((clientId: number, volume: number) => {
    const peer = peersRef.current.get(clientId);
    if (peer?.gainNode) {
      const ctx = getAudioCtx();
      const v = isMutedRef.current ? 0 : volume;
      peer.gainNode.gain.setTargetAtTime(v, ctx.currentTime, 0.1);
    }
  }, []);

  // When mute changes, flush all gains
  useEffect(() => {
    const ctx = audioCtxRef.current;
    if (!ctx) return;
    peersRef.current.forEach((peer) => {
      peer.gainNode.gain.setTargetAtTime(isMuted ? 0 : 1, ctx.currentTime, 0.1);
    });
  }, [isMuted]);

  const toggleMute = useCallback(() => setIsMuted((prev) => !prev), []);

  // ---------- cleanup ----------

  useEffect(() => {
    return () => {
      peersRef.current.forEach((_, id) => cleanupPeer(id));
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      cancelAnimationFrame(animFrameRef.current);
      audioCtxRef.current?.close().catch(() => {});
    };
  }, []);

  return { isMicOn, isMuted, micLevel, toggleMic, toggleMute, setPeerVolume };
}
