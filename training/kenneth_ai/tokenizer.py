"""A deterministic character tokenizer for tiny language-model experiments."""
from __future__ import annotations
import json
from pathlib import Path

class CharacterTokenizer:
    PAD, BOS, EOS, UNK = "<pad>", "<bos>", "<eos>", "<unk>"
    SPECIAL = (PAD, BOS, EOS, UNK)
    def __init__(self, vocabulary: list[str]):
        if len(set(vocabulary)) != len(vocabulary): raise ValueError("Vocabulary tokens must be unique")
        if tuple(vocabulary[:4]) != self.SPECIAL: raise ValueError("Vocabulary must begin with PAD, BOS, EOS, UNK")
        self.tokens = list(vocabulary)
        self.token_to_id = {token: i for i, token in enumerate(self.tokens)}
    @classmethod
    def from_text(cls, text: str) -> "CharacterTokenizer":
        return cls(list(cls.SPECIAL) + sorted(set(text)))
    @property
    def vocab_size(self) -> int: return len(self.tokens)
    def encode(self, text: str, add_bos: bool = True, add_eos: bool = True) -> list[int]:
        ids = [self.token_to_id.get(char, self.token_to_id[self.UNK]) for char in text]
        if add_bos: ids.insert(0, self.token_to_id[self.BOS])
        if add_eos: ids.append(self.token_to_id[self.EOS])
        return ids
    def decode(self, ids: list[int], skip_special: bool = True) -> str:
        output=[]
        for index in ids:
            if index < 0 or index >= len(self.tokens): raise ValueError(f"Token id out of range: {index}")
            token=self.tokens[index]
            if not (skip_special and token in self.SPECIAL): output.append(token)
        return "".join(output)
    def save(self, path: str | Path) -> None:
        target=Path(path); target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps({"tokens":self.tokens},ensure_ascii=False,indent=2),encoding="utf-8")
    @classmethod
    def load(cls, path: str | Path) -> "CharacterTokenizer":
        return cls(json.loads(Path(path).read_text(encoding="utf-8"))["tokens"])
