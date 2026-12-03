import ReactMarkdown, { defaultUrlTransform } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeRaw from 'rehype-raw'
import { withBase } from '../data/workDocs'

// A work's markdown body. Lives in its own module so Works.tsx can lazy-load it (keeps the
// markdown libraries out of the main bundle).
export default function WorkMarkdown({ body }: { body: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[rehypeRaw]}
      urlTransform={(url) => withBase(defaultUrlTransform(url))}
      components={{
        // links inside a write-up open in a new tab so the portfolio stays open
        a: ({ node: _node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />,
      }}
    >
      {body}
    </ReactMarkdown>
  )
}
