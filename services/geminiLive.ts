import { GoogleGenAI, LiveServerMessage, Modality, FunctionDeclaration, Type, LiveSession } from "@google/genai";
import { InteractionMode } from "../types";

const updateSimulationTool: FunctionDeclaration = {
  name: 'updateSimulation',
  description: 'Report the user hand position.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      x: { type: Type.NUMBER, description: 'X position 0.0-1.0' },
      y: { type: Type.NUMBER, description: 'Y position 0.0-1.0' },
      active: { type: Type.BOOLEAN, description: 'True if a hand is visible controlling the screen' }
    },
    required: ['x', 'y', 'active'],
  },
};

interface GeminiServiceProps {
  onUpdate: (x: number, y: number, mode: InteractionMode) => void;
  onStatusChange: (connected: boolean) => void;
}

export class GeminiLiveService {
  private ai: GoogleGenAI | null = null;
  private sessionPromise: Promise<LiveSession> | null = null;
  private onUpdate: (x: number, y: number, mode: InteractionMode) => void;
  private onStatusChange: (connected: boolean) => void;

  constructor({ onUpdate, onStatusChange }: GeminiServiceProps) {
    this.onUpdate = onUpdate;
    this.onStatusChange = onStatusChange;
  }

  async connect(apiKey: string) {
    try {
      this.ai = new GoogleGenAI({ apiKey });
      
      this.sessionPromise = this.ai.live.connect({
        model: 'gemini-2.5-flash-native-audio-preview-12-2025',
        callbacks: {
          onopen: () => {
            console.log('Session Connected');
            this.onStatusChange(true);
          },
          onmessage: (msg) => this.handleMessage(msg),
          onclose: () => {
            console.log('Session Closed');
            this.onStatusChange(false);
          },
          onerror: (err) => {
            console.error('Session Error', err);
            this.onStatusChange(false);
          }
        },
        config: {
          responseModalities: [Modality.AUDIO], 
          systemInstruction: `
            You are a hand-tracking vision system.
            1. Look at the video stream.
            2. If you see a human hand or fist, call 'updateSimulation' immediately with its normalized (0.0-1.0) coordinates.
            3. Consider the video MIRRORED: Left in video is X=0.0, Right is X=1.0.
            4. Ignore gesture types for now, just track the hand. Assume "active" is true if hand is present.
          `,
          tools: [{ functionDeclarations: [updateSimulationTool] }],
        }
      });
      await this.sessionPromise;
    } catch (error) {
      console.error("Connection failed", error);
      alert("Connection failed. Check your API Key.");
      this.onStatusChange(false);
    }
  }

  private handleMessage(message: LiveServerMessage) {
    if (message.toolCall) {
      message.toolCall.functionCalls.forEach(fc => {
        if (fc.name === 'updateSimulation') {
          const args = fc.args as any;
          
          if (args.active) {
            const visualX = 1.0 - (args.x || 0.5); 
            const visualY = args.y || 0.5;
            this.onUpdate(visualX, visualY, InteractionMode.ATTRACT);
          } else {
             this.onUpdate(0.5, 0.5, InteractionMode.IDLE);
          }

          this.sessionPromise?.then(session => {
            session.sendToolResponse({
              functionResponses: {
                id: fc.id,
                name: fc.name,
                response: { result: "ok" }
              }
            });
          });
        }
      });
    }
  }

  async sendFrame(base64Data: string) {
    if (!this.sessionPromise) return;
    const session = await this.sessionPromise;
    session.sendRealtimeInput({
      media: {
        mimeType: 'image/jpeg',
        data: base64Data
      }
    });
  }

  disconnect() {
    this.sessionPromise = null;
    this.onStatusChange(false);
  }
}