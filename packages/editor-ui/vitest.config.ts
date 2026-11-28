import Vue from "unplugin-vue/vite";
import { defineConfig } from "vitest/config";

/** Compiles single-file components for the component tests. */
export default defineConfig({ plugins: [Vue()] });
