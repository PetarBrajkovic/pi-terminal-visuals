# Native terminal diagrams

Use one unindented `viz` fence. Separate values with spaces; each label or value is one token. For a standalone figure, prefix the first line with `center ` before `native`. If the diagram cannot fit, Pi keeps the source readable.

## Array and B+ tree

Optional `pointers` use zero-based indices and can share a cell. Optional `eliminate` shades an inclusive range. Wrapped rows keep their indices.

```viz
native array 12 45 23 67 89 34
pointers i:4
```

```viz
native array 2 5 8 12 16 23 38
pointers L:4 M:5 R:6
eliminate 0:3
```

One level per line, spaces between nodes, `|` between keys. A parent with n keys takes n+1 children in left-to-right order.

```viz
native bplus 20|40
5|10 20|30 40|50
```

## Records and grids

Give column names, then one matching row per record.

```viz
native record ID Name Grade
42 Mark 9.5
```

Grid rows start with a row label. Brackets mark a cell.

```viz
native grid A B C D
A 0 [1] 0 1
B 1 0 1 0
C 0 1 0 1
D 1 0 1 0
```

## Stack and heap, split list, bit fields

Use `name hexAddress heapValue` for a pointer or `name value` for a scalar. Keep names and target addresses distinct.

```viz
native memory
p 0x1000 42
q 0x2000 87
x 15
```

Supply only list values. Pi adds the head, next fields and null.

```viz
native list 10 20 30
```

For proportional fields give `name:bits`, high bits first (up to 16 fields and 64 bits total).

```viz
native fields S:1 Exponent:8 Fraction:23
```

## Stack, queue and hash chains

Stack is bottom-first; queue is front-first (front exits right). Use 1–8 values each. For just one, keep the first line or use `native queue 10 20 30 40`.

```viz
native stack 10 20 30
queue 10 20 30 40
```

Give up to four buckets, one per line: index then values in traversal order. An index alone means an empty bucket.

```viz
native hash
0 12 24
1
2 14
3 15 27
```
