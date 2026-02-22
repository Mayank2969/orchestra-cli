import fs from 'node:fs/promises';

export interface Document {
  id: string;
  text: string;
}

export interface SearchResult {
  document: Document;
  score: number;
}

export class TFIDFIndex {
  private documents: Document[] = [];
  private termFrequency: Map<string, Map<string, number>> = new Map();
  private documentFrequency: Map<string, number> = new Map();
  private documentNorms: Map<string, number> = new Map();

  buildIndex(documents: Document[]): void {
    this.documents = documents;
    this.termFrequency.clear();
    this.documentFrequency.clear();
    this.documentNorms.clear();

    for (const doc of documents) {
      const tokens = this.tokenize(doc.text);
      const tf = new Map<string, number>();

      for (const token of tokens) {
        tf.set(token, (tf.get(token) || 0) + 1);
      }

      this.termFrequency.set(doc.id, tf);

      const uniqueTokens = new Set(tokens);
      for (const token of uniqueTokens) {
        this.documentFrequency.set(token, (this.documentFrequency.get(token) || 0) + 1);
      }
    }

    for (const doc of documents) {
      const tf = this.termFrequency.get(doc.id);
      if (!tf) continue;

      let norm = 0;
      for (const [term, freq] of tf) {
        const tfidf = this.computeTFIDF(freq, term);
        norm += tfidf * tfidf;
      }
      this.documentNorms.set(doc.id, Math.sqrt(norm));
    }
  }

  search(query: string, topK = 3): SearchResult[] {
    if (this.documents.length === 0) {
      return [];
    }

    const queryTokens = this.tokenize(query);
    const queryTF = new Map<string, number>();

    for (const token of queryTokens) {
      queryTF.set(token, (queryTF.get(token) || 0) + 1);
    }

    let queryNorm = 0;
    for (const [term, freq] of queryTF) {
      const tfidf = this.computeTFIDF(freq, term);
      queryNorm += tfidf * tfidf;
    }
    queryNorm = Math.sqrt(queryNorm);

    const scores: SearchResult[] = [];

    for (const doc of this.documents) {
      const docTF = this.termFrequency.get(doc.id);
      const docNorm = this.documentNorms.get(doc.id);

      if (!docTF || !docNorm || docNorm === 0) {
        scores.push({ document: doc, score: 0 });
        continue;
      }

      let dotProduct = 0;

      for (const [term, queryFreq] of queryTF) {
        const docFreq = docTF.get(term) || 0;
        if (docFreq > 0) {
          const queryTFIDF = this.computeTFIDF(queryFreq, term);
          const docTFIDF = this.computeTFIDF(docFreq, term);
          dotProduct += queryTFIDF * docTFIDF;
        }
      }

      const score = queryNorm > 0 ? dotProduct / (queryNorm * docNorm) : 0;
      scores.push({ document: doc, score });
    }

    scores.sort((a, b) => b.score - a.score);

    return scores.slice(0, topK).filter((result) => result.score > 0);
  }

  private computeTFIDF(termFreq: number, term: string): number {
    const df = this.documentFrequency.get(term);
    if (!df || df === 0 || this.documents.length === 0) return 0;
    if (this.documents.length === 1) return termFreq;

    const idf = Math.log(this.documents.length / df);
    return termFreq * idf;
  }

  private tokenize(text: string): string[] {
    return text
      .toLowerCase()
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter((token) => token.length > 0);
  }
}

export async function buildIndexFromFile(filePath: string): Promise<TFIDFIndex> {
  const content = await fs.readFile(filePath, 'utf-8');
  const lines = content.split('\n');

  const documents: Document[] = [];
  let lineNumber = 0;

  for (const line of lines) {
    lineNumber++;
    const trimmed = line.trim();
    if (trimmed.length > 0 && trimmed.startsWith('- [')) {
      documents.push({
        id: `line-${lineNumber}`,
        text: trimmed,
      });
    }
  }

  const index = new TFIDFIndex();
  index.buildIndex(documents);
  return index;
}

export async function searchFile(filePath: string, query: string, topK = 3): Promise<string[]> {
  const index = await buildIndexFromFile(filePath);
  const results = index.search(query, topK);
  return results.map((result) => result.document.text);
}
