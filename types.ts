export interface RetrievedPassage {
  id: number;
  source: string;
  text: string;
  score: number;
}


export interface Message {
  id: number;
  text: string;
  sender: 'user' | 'bot';
  passages?: RetrievedPassage[];
}
