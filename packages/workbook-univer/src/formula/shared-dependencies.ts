import { DependentOn, LRUMap, Plugin, type Injector, type IUnitRange } from "@univerjs/core";
import { AstTreeBuilder, DependencyManagerService, FormulaDependencyGenerator, FormulaDependencyTreeType, FormulaDependencyTreeVirtual,
  generateRandomDependencyTreeId, IDependencyManagerService, IFormulaDependencyGenerator, Lexer, LexerNode, UniverFormulaEnginePlugin,
  type BaseAstNode, type FormulaDependencyTree, type IFormulaDataItem, type IFormulaDependencyTree } from "@univerjs/engine-formula";

const sharedExpressions = new WeakSet<LexerNode>();

/** Reuses native compilation for authored fill sequences statically checked as local scalar arithmetic. */
export class SharedFormulaLexer extends Lexer {
  private unitId?: string;
  private anchors: ReadonlySet<string> = new Set();
  private readonly expressions = new LRUMap<string, LexerNode>(512);

  /** @param unitId - Owned calculation workbook. @param anchors - Exact expressions emitted by shared fill discovery. */
  register(unitId: string, anchors: ReadonlySet<string>): void {
    this.unitId = unitId;
    this.anchors = anchors;
    this.expressions.clear();
  }

  /** @param formula - Native authored expression. @param transformSuffix - Native lexer transform mode.
   * @param unitId - Current calculation workbook. @param column - Native defined name column context.
   * @param row - Native defined name row context. @returns The native lexer result. */
  override treeBuilder(formula: string, transformSuffix = true, unitId?: string | null, column = 0, row = 0): ReturnType<Lexer["treeBuilder"]> {
    if (!unitId || unitId !== this.unitId || !transformSuffix || !this.anchors.has(formula)) {
      return super.treeBuilder(formula, transformSuffix, unitId, column, row);
    }
    const cached = this.expressions.get(formula);
    if (cached) return cached;
    const source = super.treeBuilder(formula, transformSuffix, unitId, column, row);
    if (source instanceof LexerNode && !source.hasDefinedNames()) {
      this.expressions.set(formula, source);
      sharedExpressions.add(source);
    }
    return source;
  }

  /** Releases the expressions when the native calculation runtime closes. */
  override dispose(): void {
    this.expressions.clear();
    this.anchors = new Set();
    super.dispose();
  }
}

/** Shares parsed scalar expressions by lexer tree identity within one native interpreter. */
class SharedFormulaAstBuilder extends AstTreeBuilder {
  private readonly parsed = new WeakMap<LexerNode, BaseAstNode>();

  /** @param lexerNode - Native expression to parse. @returns The executable native syntax tree. */
  override parse(lexerNode: LexerNode): ReturnType<AstTreeBuilder["parse"]> {
    if (!sharedExpressions.has(lexerNode)) return super.parse(lexerNode);
    const cached = this.parsed.get(lexerNode);
    if (cached) return cached;
    const result = super.parse(lexerNode);
    if (result) this.parsed.set(lexerNode, result);
    return result;
  }
}

/** A shared member can reuse its translated ranges for one insertion into the native dependency index. */
class SharedFormulaMember extends FormulaDependencyTreeVirtual {
  private indexingRanges: IUnitRange[] | undefined;

  /** @param anchor - Current native dependency tree of the fill origin.
   * @param id - Native tree identity. @param offset - The member's native row and column offsets. */
  constructor(anchor: FormulaDependencyTree, id: number, offset: IFormulaDataItem) {
    super();
    this.refTree = anchor;
    this.treeId = id;
    this.refOffsetX = offset.x ?? 0;
    this.refOffsetY = offset.y ?? 0;
  }

  /** @returns Translated coordinates for this member at the current dependency revision. */
  override get rangeList(): IUnitRange[] {
    return this.indexingRanges ?? super.rangeList;
  }

  /** Translates the anchor's ranges once for the synchronous native registration. */
  beginIndexing(): void { this.indexingRanges = super.rangeList; }

  /** Discards the transient view so later anchor changes are visible. */
  endIndexing(): void { this.indexingRanges = undefined; }
}

/** Keeps the native point and rectangle indexes while sharing the member's range reads during insertion. */
class SharedFormulaDependencyManager extends DependencyManagerService {
  /** @param tree - Native dependency about to be inserted or refreshed. */
  override addDependencyRTreeCache(tree: IFormulaDependencyTree): void {
    if (!(tree instanceof SharedFormulaMember)) return super.addDependencyRTreeCache(tree);
    tree.beginIndexing();
    try { super.addDependencyRTreeCache(tree); }
    finally { tree.endIndexing(); }
  }
}

/** Reuses the native dependency compiler context for each shared arithmetic formula. */
class SharedFormulaDependencies extends FormulaDependencyGenerator {
  /** @param anchor - Native tree of an authored fill origin. @param member - Offsets of its shared formula member.
   * @returns Native virtual tree scoped to the current calculation. */
  protected override _createVirtualFDtree(anchor: FormulaDependencyTree, member: IFormulaDataItem): FormulaDependencyTreeVirtual {
    return new SharedFormulaMember(anchor, generateRandomDependencyTreeId(this._dependencyManagerService), member);
  }

  /** @param tree - Native dependency being registered. @returns The native parsed expression for this dependency. */
  protected override _getTreeNode(tree: Pick<IFormulaDependencyTree, "unitId" | "subUnitId" | "formula" | "row" | "column">) {
    const anchor = tree instanceof FormulaDependencyTreeVirtual && tree.type === FormulaDependencyTreeType.NORMAL_FORMULA
      && !this._currentConfigService.isForceCalculate()
      ? tree.refTree : undefined;
    return super._getTreeNode(anchor ?? tree);
  }
}

/** Installs shared compilation before formula services start in a calculation projection. */
export class UniverSharedFormulaPlugin extends Plugin {
  static override pluginName = "QUIREKIT_SHARED_FORMULAS";

  /** @param _injector - Services for this headless runtime. */
  constructor(protected readonly _injector: Injector) { super(); }

  /** Supplies the shared compiler before the native dependency and calculation services start. */
  override onStarting(): void {
    this._injector.replace([Lexer, { useClass: SharedFormulaLexer }]);
    this._injector.replace([AstTreeBuilder, { useClass: SharedFormulaAstBuilder }]);
    this._injector.replace([IDependencyManagerService, { useClass: SharedFormulaDependencyManager }]);
    this._injector.replace([IFormulaDependencyGenerator, { useClass: SharedFormulaDependencies }]);
  }
}

DependentOn(UniverFormulaEnginePlugin)(UniverSharedFormulaPlugin);
