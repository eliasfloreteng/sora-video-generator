import OpenAI from "openai"
import type { VideoJob } from "../types"

export class OpenAIClient {
  private client: OpenAI

  constructor(apiKey: string) {
    this.client = new OpenAI({ apiKey })
  }

  async createVideo(
    prompt: string,
    model: "sora-2" | "sora-2-pro",
    size: "1280x720" | "1920x1080" = "1280x720",
    seconds: "4" | "8" | "12" = "4"
  ): Promise<any> {
    try {
      const video = await this.client.videos.create({
        model,
        prompt,
        size: size as any,
        seconds: seconds as any,
      })

      return video
    } catch (error: any) {
      throw new Error(`Failed to create video: ${error.message}`)
    }
  }

  async getVideoStatus(videoId: string): Promise<any> {
    try {
      const video = await this.client.videos.retrieve(videoId)
      return video
    } catch (error: any) {
      throw new Error(`Failed to get video status: ${error.message}`)
    }
  }

  async downloadVideo(videoId: string): Promise<ArrayBuffer> {
    try {
      const content = await this.client.videos.downloadContent(videoId)
      return await content.arrayBuffer()
    } catch (error: any) {
      throw new Error(`Failed to download video: ${error.message}`)
    }
  }

  async remixVideo(videoId: string, prompt: string): Promise<any> {
    try {
      const video = await this.client.videos.remix(videoId, { prompt })
      return video
    } catch (error: any) {
      throw new Error(`Failed to remix video: ${error.message}`)
    }
  }

  async deleteVideo(videoId: string): Promise<void> {
    try {
      await this.client.videos.delete(videoId)
    } catch (error: any) {
      throw new Error(`Failed to delete video: ${error.message}`)
    }
  }
}
