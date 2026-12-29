import { defineComponent, h, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch, type PropType } from 'vue';
import { mountInkWash } from '../core/host';
import type { InkScene, InkViewTarget, InkWashController, InkWashOptions, InkWashOrbit } from '../types';

/** 水墨背景；首帧成功后设置 data-ready，宿主 CSS 拥有配色和淡入。 */
export const InkWash = defineComponent({
    name: 'InkWash',
    props: {
        /** 画面题材。 */
        scene: { type: Object as PropType<InkScene>, required: true },
        /** 固定视角或拖动环转。 */
        orbit: { type: String as PropType<InkWashOrbit>, default: 'fixed' },
        /** 显影后停止且不接收指针。 */
        still: { type: Boolean, default: false },
        /** 关闭主体环境动画，仍可拖动和洇墨。 */
        ambient: { type: Boolean, default: true },
        /** 直接绘制一帧完整静景，适用于主题缩略图。 */
        frozen: { type: Boolean, default: false },
        /** 前景留白。 */
        clearing: { type: Object as PropType<InkWashOptions['clearing']>, default: undefined },
        /** 视点高度。 */
        eye: { type: Number, default: undefined },
        /** 会改变主题的祖先属性。 */
        themeAttributes: { type: Array as PropType<string[]>, default: undefined },
    },
    setup(props, { expose }) {
        const canvas = shallowRef<HTMLCanvasElement | null>(null);
        const revision = ref(0);
        let controller: InkWashController | null = null;
        let mounted = false;
        /** 挂载新的主题画布；释放后的 WebGL 上下文不能重用。 */
        function start(): void {
            if (!canvas.value || !mounted) return;
            controller = mountInkWash(canvas.value, {
                scene: props.scene, frozen: props.frozen, orbit: props.orbit, ambient: props.ambient, still: props.still,
                ...(props.themeAttributes && { themeAttributes: props.themeAttributes }),
                ...(props.clearing && { clearing: props.clearing }),
                ...(props.eye === undefined ? {} : { eye: props.eye }),
            }, rebuild);
        }
        /** @returns 新配置对应的画布已创建。 */
        async function rebuild(): Promise<void> {
            if (!mounted) return;
            controller?.destroy(); controller = null;
            const generation = ++revision.value;
            await nextTick();
            if (mounted && generation === revision.value) start();
        }
        onMounted(() => { mounted = true; start(); });
        watch(() => [props.scene, props.orbit, props.still, props.ambient, props.frozen, props.eye, props.clearing, props.themeAttributes], rebuild, { deep: true });
        expose({
            /** @param target 镜头目标。 */
            setView: (target: InkViewTarget) => controller?.setView(target),
            /** @returns 当前世界坐标镜头；挂载前为 null。 */
            getView: () => controller?.getView() ?? null,
        });
        onBeforeUnmount(() => { mounted = false; controller?.destroy(); });
        return () => h('canvas', { key: revision.value, ref: canvas, class: 'ink-wash', 'aria-hidden': 'true' });
    },
});
