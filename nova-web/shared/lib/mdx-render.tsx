import { MDXRemote as MDXRemoteBase } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import { getMdxComponents } from "@/app/(site)/blog/_components/mdx-components";

interface Props {
  source: string;
}

export function MDXRemote({ source }: Props) {
  return (
    <MDXRemoteBase
      source={source}
      options={{ mdxOptions: { remarkPlugins: [remarkGfm] } }}
      components={getMdxComponents()}
    />
  );
}
