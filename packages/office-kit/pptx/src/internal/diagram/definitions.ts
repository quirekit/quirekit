import { NS } from '../xml/index.ts';
import { definitionId } from './families.ts';
import { colorsId, styleId } from './model.ts';
import type { SmartArtLayout } from './types.ts';

const namespaces = `xmlns:dgm="${NS.diagram}" xmlns:a="${NS.dml}"`;
const algorithms = { cycle: 'cycle', process: 'lin', list: 'lin', grid: 'snake' };
const label = `<dgm:layoutNode name="node" styleLbl="node0">
  <dgm:alg type="tx"/><dgm:shape type="roundRect"/><dgm:presOf axis="self"/>
</dgm:layoutNode>`;

/**
 * Supply both sites and zero endpoint padding. With implicit padding a
 * desktop renderer can shorten the line all the way to the central bar.
 * @param route - Routing for the selected layout.
 * @param start - Starting site.
 * @param end - Ending site.
 * @returns One connector for the current transition.
 */
function connector(route: 'bend' | 'curve' | 'stra', start: string, end: string): string {
  return `<dgm:layoutNode name="conn" styleLbl="conn">
    <dgm:alg type="conn">
      <dgm:param type="connRout" val="${route}"/>
      <dgm:param type="dim" val="1D"/><dgm:param type="endSty" val="noArr"/>
      <dgm:param type="begPts" val="${start}"/><dgm:param type="endPts" val="${end}"/>
    </dgm:alg>
    <dgm:shape type="conn"/><dgm:presOf axis="self"/>
    <dgm:constrLst><dgm:constr type="begPad" val="0"/><dgm:constr type="endPad" val="0"/></dgm:constrLst>
  </dgm:layoutNode>`;
}

/**
 * Use a forest as the root. Only the descendants of a parent receive branch
 * connectors. A named loop gives each depth the same definition and sizing.
 * @returns Recursive hierarchy layout in native diagram coordinates.
 */
function hierarchyLayout(): string {
  return `<dgm:alg type="hierChild"/>
    <dgm:constrLst>
      <dgm:constr type="w" for="des" forName="node" refType="w"/>
      <dgm:constr type="h" for="des" forName="node" refType="w" refFor="des" refForName="node" fact="0.54"/>
      <dgm:constr type="sibSp" for="des" forName="row" refType="w" refFor="des" refForName="node" fact="0.15"/>
      <dgm:constr type="sp" for="des" forName="branch" refType="h" refFor="des" refForName="node" fact="0.45"/>
      <dgm:constr type="bendDist" for="des" ptType="parTrans" refType="h" refFor="des" refForName="node" fact="0.225"/>
    </dgm:constrLst>
    <dgm:forEach name="roots" axis="ch" ptType="node">
      <dgm:forEach name="subtree" axis="self" ptType="node">
        <dgm:layoutNode name="branch">
          <dgm:alg type="hierRoot"/>${label}
          <dgm:layoutNode name="row">
            <dgm:alg type="hierChild"/>
            <dgm:forEach name="children" axis="ch" ptType="node">
              <dgm:forEach name="links" axis="precedSib" ptType="parTrans" cnt="1" st="-1">
                ${connector('bend', 'bCtr', 'tCtr')}
              </dgm:forEach>
              <dgm:forEach ref="subtree"/>
            </dgm:forEach>
          </dgm:layoutNode>
        </dgm:layoutNode>
      </dgm:forEach>
    </dgm:forEach>`;
}

/**
 * @param layout - Single-level diagram.
 * @returns Desktop sizing and connection rules, relative to one label.
 */
function flatLayout(layout: Exclude<SmartArtLayout, 'hierarchy'>): string {
  const direction = layout === 'list' ? 'fromT' : 'fromL';
  const linear = algorithms[layout] === 'lin' ? `<dgm:param type="linDir" val="${direction}"/>` : '';
  const cycle = layout === 'cycle';
  const line = cycle || layout === 'process' ? `<dgm:forEach name="links" axis="followSib" ptType="sibTrans" cnt="1" hideLastTrans="${cycle ? 0 : 1}">
    ${cycle ? connector('curve', 'radial', 'radial') : connector('stra', 'auto', 'auto')}
  </dgm:forEach>` : '';
  const gap = layout === 'process' ? 'type="w" for="ch" forName="conn"' : cycle ? 'type="sibSp"' : 'type="sp"';
  return `<dgm:alg type="${algorithms[layout]}">${linear}</dgm:alg>
    <dgm:constrLst>
      <dgm:constr type="w" for="ch" forName="node" refType="w"/>
      <dgm:constr type="h" for="ch" forName="node" refType="w" refFor="ch" refForName="node" fact="${cycle ? 0.45 : 0.55}"/>
      <dgm:constr ${gap} refType="${layout === 'list' ? 'h' : 'w'}" refFor="ch" refForName="node" fact="${cycle ? 0.28 : 0.15}"/>
    </dgm:constrLst>
    <dgm:forEach name="children" axis="ch" ptType="node">${label}${line}</dgm:forEach>`;
}

/**
 * Author independent diagram definitions. The layout name, data model and
 * presentation point names match the cached drawing so it can be regenerated.
 * @param layout - Validated family.
 * @returns Layout definition containing no user text.
 */
export function layoutDefinition(layout: SmartArtLayout): string {
  return `<dgm:layoutDef ${namespaces} uniqueId="${definitionId(layout)}" defStyle="${styleId}">
    <dgm:title lang="en" val="QuireKit ${layout}"/>
    <dgm:layoutNode name="root">${layout === 'hierarchy' ? hierarchyLayout() : flatLayout(layout)}</dgm:layoutNode>
  </dgm:layoutDef>`;
}

/** @returns DrawingML quick style with separate connector and content entries. */
export function styleDefinition(): string {
  const entries = ['node0', 'conn'].map(name => `<dgm:styleLbl name="${name}"><dgm:style>
    <a:lnRef idx="${name === 'conn' ? 2 : 0}"><a:schemeClr val="accent1"/></a:lnRef>
    <a:fillRef idx="${name === 'conn' ? 0 : 1}"><a:schemeClr val="accent1"/></a:fillRef>
    <a:effectRef idx="0"><a:schemeClr val="accent1"/></a:effectRef>
    <a:fontRef idx="minor"><a:schemeClr val="lt1"/></a:fontRef>
  </dgm:style></dgm:styleLbl>`).join('');
  return `<dgm:styleDef ${namespaces} uniqueId="${styleId}"><dgm:title lang="en" val="Solid"/>${entries}</dgm:styleDef>`;
}

/** @returns Colour labels used by each node and connector. */
export function colorsDefinition(): string {
  return `<dgm:colorsDef ${namespaces} uniqueId="${colorsId}"><dgm:title lang="en" val="Ocean"/>
    <dgm:styleLbl name="node0"><dgm:fillClrLst meth="cycle">
      <a:srgbClr val="20466B"/><a:srgbClr val="116C76"/><a:srgbClr val="305695"/><a:srgbClr val="60508A"/>
    </dgm:fillClrLst><dgm:txFillClrLst><a:srgbClr val="FFFFFF"/></dgm:txFillClrLst></dgm:styleLbl>
    <dgm:styleLbl name="conn"><dgm:linClrLst><a:srgbClr val="7398B7"/></dgm:linClrLst></dgm:styleLbl>
  </dgm:colorsDef>`;
}
