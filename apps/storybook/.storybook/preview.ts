import type { Preview } from "@storybook/nextjs-vite";
import "./storybook.css";

const preview: Preview = {
  parameters: {
    controls: { expanded: true },
    nextjs: { appDirectory: true },
  },
  tags: ["autodocs"],
};

export default preview;
