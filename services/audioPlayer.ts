// A singleton class that encapsulates the Web Audio API to handle browser quirks,
// such as suspended audio contexts and autoplay policies. It provides a robust
// way to manage audio playback initiated by user gestures.

class AudioPlayer {
    private audioContext: AudioContext | null = null;
    private sourceNode: AudioBufferSourceNode | null = null;
    private onPlaybackEnd: (() => void) | null = null;
    private playbackStartTime: number = 0;
    private pauseOffset: number = 0;

    constructor() {
        this.initContext();
    }

    private initContext() {
        try {
            // Ensure we don't create a new context if a valid one exists.
            if (this.audioContext && this.audioContext.state !== 'closed') {
                return;
            }
            const Ctx = window.AudioContext || (window as any).webkitAudioContext;
            if (Ctx) {
                this.audioContext = new Ctx();
            } else {
                throw new Error("Web Audio API not supported.");
            }
        } catch (e) {
            console.error("Failed to initialize AudioContext:", e);
        }
    }

    /**
     * Unlocks the audio context. Must be called from within a user gesture handler (e.g., a click event).
     * This is crucial for complying with modern browser autoplay policies.
     */
    public async unlock(): Promise<boolean> {
        this.initContext(); // Ensure context is initialized
        if (!this.audioContext) return false;
        if (this.audioContext.state === 'running') return true;

        try {
            await this.audioContext.resume();
            // FIX: The TypeScript compiler might not correctly infer that `resume()` changes the `readonly state` property.
            // After `await`, the state is guaranteed to be 'running' if resume() was successful.
            return true;
        } catch (e) {
            console.error("Failed to unlock AudioContext:", e);
            return false;
        }
    }

    /**
     * Plays an audio buffer from the beginning.
     * @param audioBuffer The buffer to play.
     * @param onEnded A callback to execute when playback finishes.
     */
    public async play(audioBuffer: AudioBuffer, onEnded: () => void) {
        if (!this.audioContext) return;

        this.stop(); // Stop any existing playback before starting anew.

        this.onPlaybackEnd = onEnded;
        this.sourceNode = this.audioContext.createBufferSource();
        this.sourceNode.buffer = audioBuffer;
        this.sourceNode.connect(this.audioContext.destination);
        
        this.sourceNode.onended = () => {
            // Check if the onPlaybackEnd callback is still relevant before calling it.
            if (typeof this.onPlaybackEnd === 'function') {
                this.onPlaybackEnd();
            }
        };

        this.playbackStartTime = this.audioContext.currentTime;
        this.pauseOffset = 0;
        this.sourceNode.start(0);
    }
    
    /**
     * Pauses the currently playing audio by suspending the AudioContext.
     */
    public pause() {
        if (!this.audioContext || this.audioContext.state !== 'running') return;
        this.audioContext.suspend().then(() => {
            this.pauseOffset = this.audioContext!.currentTime - this.playbackStartTime;
        });
    }
    
    /**
     * Resumes the paused audio.
     */
    public resume() {
        if (!this.audioContext || this.audioContext.state !== 'suspended') return;
        this.audioContext.resume().then(() => {
            // Adjust start time to account for the pause duration.
            this.playbackStartTime = this.audioContext!.currentTime - this.pauseOffset;
        });
    }
    
    /**
     * Stops playback immediately and clears the on-ended callback.
     */
    public stop() {
        if (this.sourceNode) {
            this.onPlaybackEnd = null; // Prevent onEnded from firing on a manual stop.
            try {
                this.sourceNode.stop(0);
            } catch (e) {
                // Ignore errors if the source is already stopped.
            }
            this.sourceNode.disconnect();
            this.sourceNode = null;
        }
    }

    /**
     * Gets the current playback time in seconds.
     */
    public get currentTime(): number {
        if (!this.audioContext) return 0;
        if (this.audioContext.state === 'suspended') {
            return this.pauseOffset;
        }
        return this.audioContext.currentTime - this.playbackStartTime;
    }
    
    /**
     * Provides access to the underlying AudioContext, primarily for creating buffers.
     */
    public get context(): AudioContext | null {
        return this.audioContext;
    }
}

// Export a singleton instance to be used across the application.
export const audioPlayer = new AudioPlayer();