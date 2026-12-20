export interface ChoiceEditorOption {
  id: string;
  text: string;
  correct: boolean;
}

export interface MatchingEditorPair {
  id: string;
  left: string;
  right: string;
}

export interface SequenceEditorItem {
  id: string;
  text: string;
}
