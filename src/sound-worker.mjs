import { renderGraph } from './sound-graph.mjs';
self.onmessage = ({ data }) => {
  try {
    const result = renderGraph(data.graph, data.id),
      p = result.pcm;
    self.postMessage(result, p ? [p.left.buffer, p.right.buffer] : []);
  } catch (e) {
    self.postMessage({ error: e.message, nodeId: e.nodeId });
  }
};
