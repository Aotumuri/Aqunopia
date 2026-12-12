// A submitted buffer owns immutable vertices, indices and (for batches)
// one reusable instance stream. A scene can release it without a GL context.
export interface BufferMesh {
  readonly bytes: number
  dispose(): void
}
