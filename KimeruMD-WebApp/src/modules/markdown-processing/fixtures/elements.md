---
paths:
  - "src/**" # a comment
name: 'quoted'
---

# Every element

A paragraph with **bold**, *italic*, __bold too__, _italic too_, ~~strike~~ and `code`.
A soft line break above, and a hard break with spaces  
and with a backslash\
here. Entities &copy; &amp; and escapes \* \_ \# stay.

Setext heading
--------------

### ATX heading with a closing sequence ###

- Bullet one
- Bullet two
  - Nested bullet
    - Nested again
- Bullet three

* Star bullet
* Star bullet two

+ Plus bullet

1. First
2. Second
   1. Nested ordered
3. Third

3) Paren start at three
4) Four

- [ ] Open task
- [x] Done task

- Loose item one

- Loose item two

> A blockquote with *emphasis*.
>
> > A nested quote.

> [!NOTE]
> A GitHub alert.

---

***

___

```ts
const a = 1 * 2 // no *escaping* here
  indented()
```

~~~
tilde fence
~~~

````md
```inner```
````

    indented code block

| Left | Center | Right |
| :--- | :---: | ---: |
| a | b | c |
| `x \| y` | **z** | [l](https://example.com) |

|a|b|
|-|-|
|1|2|

[Inline link](https://example.com "Title") and <https://example.com> and https://bare.example.com and mail@example.com.

A [reference link][ref] and an image reference ![alt][img].

[ref]: https://example.com/ref "Ref title"
[img]: ./image.png

![An image](./images/pic%20one.png "Pic")

Claude Code imports: @docs/04-development/workflow.md and @~/.claude/my-instructions.md and @README.md.

@.claude/rules/frontend.md

Not imports: me@example.com and @someone.

<!-- An HTML comment -->

<details>
<summary>Summary</summary>

Body *inside* details.

</details>

<example>
user: do *this*
assistant: done
</example>

Inline <kbd>Ctrl</kbd>+<kbd>S</kbd> and <br> tags.

Footnote reference[^1] and $inline math$ stay.

[^1]: The footnote text.

$$
x^2
$$

Term
: Definition list

:smile: and [[wiki link]] are kept.

Final paragraph.
