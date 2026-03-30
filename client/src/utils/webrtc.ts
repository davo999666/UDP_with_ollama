export function waitForIceGatheringComplete(
  peer: RTCPeerConnection
): Promise<void> {
  return new Promise<void>((resolve) => {
    if (peer.iceGatheringState === "complete") {
      resolve();
      return;
    }

    function checkState(): void {
      if (peer.iceGatheringState === "complete") {
        peer.removeEventListener("icegatheringstatechange", checkState);
        resolve();
      }
    }

    peer.addEventListener("icegatheringstatechange", checkState);
  });
}