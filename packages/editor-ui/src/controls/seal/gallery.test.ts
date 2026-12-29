import {expect, test} from "vitest";
import {editorSealGallery} from "./gallery";

test("library actions keep host commands separate from local removal in both editors",() => {
  const gallery = editorSealGallery("en",[]);
  expect(gallery.title("A")).toBe("Actions for A");
  expect(gallery.menu([{value:"remove",label:"Unbind",disabled:true}]).map(item => item.value))
    .toEqual(["edit","host:remove","remove"]);
  expect(gallery.menu([{value:"edit",label:"Adjust",disabled:true}],false,false))
    .toEqual([{value:"host:edit",label:"Adjust",disabled:true}]);
  expect(editorSealGallery("zh-CN",[]).title("合约章")).toBe("合约章的操作");
});
