"""Generate the offline external-link regression with openpyxl 3.1.5."""

from pathlib import Path

from openpyxl import Workbook
from openpyxl.packaging.relationship import Relationship
from openpyxl.workbook.external_link.external import (
    ExternalBook,
    ExternalCell,
    ExternalLink,
    ExternalRow,
    ExternalSheetData,
    ExternalSheetDataSet,
    ExternalSheetNames,
)


def linked_book(target, sheet_names, sheet_index, records):
    """Create an external workbook with cached cells on one of its sheets."""
    rows = [
        ExternalRow(
            r=row,
            cell=[ExternalCell(r=f"B{row}", t=kind, v=value)],
        )
        for row, kind, value in records
    ]
    link = ExternalLink(
        externalBook=ExternalBook(
            id="rId1",
            sheetNames=ExternalSheetNames(sheetName=sheet_names),
            sheetDataSet=ExternalSheetDataSet(
                sheetData=[ExternalSheetData(sheetId=sheet_index, row=rows)]
            ),
        )
    )
    link.file_link = Relationship(
        Id="rId1", type="externalLinkPath", Target=target, TargetMode="External"
    )
    return link


workbook = Workbook()
report = workbook.active
report.title = "汇总"
report["A1"] = "跨簿回款"
report["B1"] = 2
report["A2"] = "=SUM('[1]回款 明细'!$B$2:$B$4)"
report["A3"] = "=SUM('[2]回款 明细'!$B$2:$B$3)"
report["A4"] = "=A2-A3+B1"
report["A5"] = "='[1]回款 明细'!$B$10"
report["A7"] = "='[1]回款 明细'!$B$2:$B$4"
report["A10"] = "='[1]回款 明细'!$B$5"
report["A11"] = "='[1]回款 明细'!$B$6"
workbook._external_links = [
    linked_book(
        "https://example.invalid/receivables.xlsx", ["目录", "回款 明细"], 1,
        [(2, "n", "7"), (3, "n", "13"), (4, "n", None), (5, "str", "0007"), (6, "e", "#N/A")],
    ),
    linked_book("previous.xlsx", ["回款 明细"], 0, [(2, "n", "4"), (3, "n", "5")]),
]
workbook.save(Path(__file__).with_name("cached-report.xlsx"))
