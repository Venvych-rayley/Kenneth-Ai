"""Small CPU tensor and reverse-mode autodiff engine (pure Python).

Supported shapes are rectangular. Broadcasting is deliberately limited to
scalars; elementwise tensor operations require identical shapes.
"""
from __future__ import annotations

import math
from functools import reduce
from operator import mul
from typing import Iterable, Sequence

Shape = tuple[int, ...]


def _size(shape: Shape) -> int:
    if any(d < 1 for d in shape):
        raise ValueError("Tensor dimensions must be positive integers.")
    return reduce(mul, shape, 1)


def _flatten(value) -> tuple[list[float], Shape]:
    if isinstance(value, (int, float)):
        number = float(value)
        if not math.isfinite(number):
            raise ValueError("Tensor values must be finite.")
        return [number], ()
    if not isinstance(value, (list, tuple)) or not value:
        raise ValueError("Tensor data must be a number or a non-empty rectangular list.")
    children = [_flatten(item) for item in value]
    child_shape = children[0][1]
    if any(shape != child_shape for _, shape in children):
        raise ValueError("Tensor data must be rectangular.")
    values = [number for child, _ in children for number in child]
    return values, (len(children),) + child_shape


def _nested(values: Sequence[float], shape: Shape):
    if not shape:
        return float(values[0])
    stride = _size(shape[1:]) if len(shape) > 1 else 1
    return [_nested(values[i * stride:(i + 1) * stride], shape[1:]) for i in range(shape[0])]


class Tensor:
    """A small tensor with scalar broadcasting and reverse-mode autodiff."""

    def __init__(self, data, *, requires_grad: bool = False, _shape: Shape | None = None):
        if _shape is None:
            values, shape = _flatten(data)
        else:
            shape = tuple(_shape)
            values = [float(v) for v in data]
            if len(values) != _size(shape):
                raise ValueError("Flat data length does not match tensor shape.")
            if not all(math.isfinite(v) for v in values):
                raise ValueError("Tensor values must be finite.")
        self.data = values
        self.shape = shape
        self.requires_grad = bool(requires_grad)
        self.grad = [0.0] * len(values) if self.requires_grad else None
        self._parents: tuple[Tensor, ...] = ()
        self._backward = lambda: None

    @classmethod
    def _from(cls, values, shape, requires_grad=False):
        return cls(values, _shape=shape, requires_grad=requires_grad)

    @property
    def ndim(self) -> int:
        return len(self.shape)

    @property
    def size(self) -> int:
        return len(self.data)

    def tolist(self):
        return _nested(self.data, self.shape)

    def item(self) -> float:
        if self.shape:
            raise ValueError("item() requires a scalar tensor.")
        return self.data[0]

    def _coerce(self, other) -> "Tensor":
        return other if isinstance(other, Tensor) else Tensor(other)

    def _binary(self, other, fn, left_grad, right_grad):
        other = self._coerce(other)
        if self.shape == other.shape:
            shape = self.shape
            pairs = zip(self.data, other.data)
            left_values, right_values = self.data, other.data
            scalar_left = scalar_right = False
        elif other.shape == ():
            shape = self.shape
            pairs = ((a, other.data[0]) for a in self.data)
            left_values, right_values = self.data, [other.data[0]] * self.size
            scalar_left, scalar_right = False, True
        elif self.shape == ():
            shape = other.shape
            pairs = ((self.data[0], b) for b in other.data)
            left_values, right_values = [self.data[0]] * other.size, other.data
            scalar_left, scalar_right = True, False
        else:
            raise ValueError(f"Shape mismatch: {self.shape} and {other.shape}")
        out = Tensor._from([fn(a, b) for a, b in pairs], shape,
                           self.requires_grad or other.requires_grad)
        out._parents = (self, other)

        def backward():
            if out.grad is None:
                return
            if self.requires_grad:
                contributions = [left_grad(a, b, g) for a, b, g in zip(left_values, right_values, out.grad)]
                if scalar_left:
                    self.grad[0] += sum(contributions)
                else:
                    for i, value in enumerate(contributions):
                        self.grad[i] += value
            if other.requires_grad:
                contributions = [right_grad(a, b, g) for a, b, g in zip(left_values, right_values, out.grad)]
                if scalar_right:
                    other.grad[0] += sum(contributions)
                else:
                    for i, value in enumerate(contributions):
                        other.grad[i] += value
        out._backward = backward
        return out

    def __add__(self, other):
        return self._binary(other, lambda a,b:a+b, lambda a,b,g:g, lambda a,b,g:g)

    def __radd__(self, other): return self + other
    def __sub__(self, other):
        return self._binary(other, lambda a,b:a-b, lambda a,b,g:g, lambda a,b,g:-g)
    def __rsub__(self, other): return self._coerce(other) - self
    def __mul__(self, other):
        return self._binary(other, lambda a,b:a*b, lambda a,b,g:g*b, lambda a,b,g:g*a)
    def __rmul__(self, other): return self * other
    def __truediv__(self, other):
        return self._binary(other, lambda a,b:a/b,
                            lambda a,b,g:g/b,
                            lambda a,b,g:-g*a/(b*b))
    def __neg__(self): return self * -1.0

    def matmul(self, other: "Tensor") -> "Tensor":
        other = self._coerce(other)
        if self.ndim != 2 or other.ndim != 2 or self.shape[1] != other.shape[0]:
            raise ValueError("matmul requires 2D tensors with compatible inner dimensions.")
        m, k = self.shape
        _, n = other.shape
        result = [sum(self.data[i*k+p] * other.data[p*n+j] for p in range(k))
                  for i in range(m) for j in range(n)]
        out = Tensor._from(result, (m,n), self.requires_grad or other.requires_grad)
        out._parents = (self, other)
        def backward():
            if out.grad is None: return
            if self.requires_grad:
                for i in range(m):
                    for p in range(k):
                        self.grad[i*k+p] += sum(out.grad[i*n+j] * other.data[p*n+j] for j in range(n))
            if other.requires_grad:
                for p in range(k):
                    for j in range(n):
                        other.grad[p*n+j] += sum(self.data[i*k+p] * out.grad[i*n+j] for i in range(m))
        out._backward = backward
        return out

    def __matmul__(self, other): return self.matmul(other)

    def transpose(self) -> "Tensor":
        if self.ndim != 2:
            raise ValueError("transpose currently supports 2D tensors only.")
        rows, cols = self.shape
        indices = [r*cols+c for c in range(cols) for r in range(rows)]
        out = Tensor._from([self.data[i] for i in indices], (cols, rows), self.requires_grad)
        out._parents = (self,)
        def backward():
            if self.requires_grad:
                for j, source in enumerate(indices):
                    self.grad[source] += out.grad[j]
        out._backward = backward
        return out

    T = property(transpose)

    def reshape(self, shape: Sequence[int]) -> "Tensor":
        shape = tuple(int(d) for d in shape)
        if _size(shape) != self.size:
            raise ValueError("reshape must preserve the number of elements.")
        out = Tensor._from(self.data, shape, self.requires_grad)
        out._parents = (self,)
        def backward():
            if self.requires_grad:
                for i, value in enumerate(out.grad): self.grad[i] += value
        out._backward = backward
        return out

    def sum(self) -> "Tensor":
        out = Tensor(sum(self.data), requires_grad=self.requires_grad)
        out._parents = (self,)
        def backward():
            if self.requires_grad:
                for i in range(self.size): self.grad[i] += out.grad[0]
        out._backward = backward
        return out

    def mean(self) -> "Tensor":
        return self.sum() / self.size

    def _unary(self, fn, derivative):
        values = [fn(v) for v in self.data]
        out = Tensor._from(values, self.shape, self.requires_grad)
        out._parents = (self,)
        def backward():
            if self.requires_grad:
                for i, (x, y) in enumerate(zip(self.data, out.data)):
                    self.grad[i] += out.grad[i] * derivative(x, y)
        out._backward = backward
        return out

    def relu(self): return self._unary(lambda x:max(0.0,x), lambda x,y:1.0 if x>0 else 0.0)
    def tanh(self): return self._unary(math.tanh, lambda x,y:1.0-y*y)
    def sigmoid(self):
        def fn(x):
            x=max(-30.0,min(30.0,x))
            return 1.0/(1.0+math.exp(-x))
        return self._unary(fn, lambda x,y:y*(1.0-y))

    def backward(self, gradient: float | Sequence[float] | None = None):
        if not self.requires_grad:
            raise ValueError("Cannot call backward() on a tensor without gradients.")
        if gradient is None:
            if self.size != 1:
                raise ValueError("A gradient is required for non-scalar outputs.")
            seed = [1.0]
        elif isinstance(gradient, (int,float)):
            if self.size != 1: raise ValueError("Scalar gradient requires scalar output.")
            seed = [float(gradient)]
        else:
            seed = [float(v) for v in gradient]
            if len(seed) != self.size: raise ValueError("Gradient shape mismatch.")
        if not all(math.isfinite(v) for v in seed):
            raise ValueError("Gradient values must be finite.")
        topo, visited = [], set()
        def visit(node):
            if id(node) in visited: return
            visited.add(id(node))
            for parent in node._parents: visit(parent)
            topo.append(node)
        visit(self)
        for node in topo:
            if node.grad is not None:
                node.grad[:] = [0.0] * node.size
        self.grad[:] = seed
        for node in reversed(topo):
            node._backward()

    def zero_grad(self):
        if self.grad is not None:
            self.grad[:] = [0.0] * self.size

    def __repr__(self):
        return f"Tensor(shape={self.shape}, data={self.tolist()!r}, requires_grad={self.requires_grad})"
