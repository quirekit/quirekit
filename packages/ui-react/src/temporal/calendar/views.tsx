import { DatePicker, useDatePickerContext } from "@ark-ui/react/date-picker";
import { QuireIcon } from "../../providers/icon";

/** @param props - Whether year/month navigation is locked. @returns Accessible calendar navigation. */
function Navigation({ locked }: { locked: boolean }) {
  const api = useDatePickerContext();
  return <DatePicker.ViewControl className="qk-calendar__navigation">
    <DatePicker.PrevTrigger className="qk-calendar__navigation-button qk-calendar__button"><QuireIcon name="chevronLeft" size={16} /></DatePicker.PrevTrigger>
    {locked || api.view === "year" ? <span className="qk-calendar__title qk-calendar__button"><DatePicker.RangeText /></span>
      : <DatePicker.ViewTrigger className="qk-calendar__heading qk-calendar__button"><DatePicker.RangeText /></DatePicker.ViewTrigger>}
    <DatePicker.NextTrigger className="qk-calendar__navigation-button qk-calendar__button"><QuireIcon name="chevronRight" size={16} /></DatePicker.NextTrigger>
  </DatePicker.ViewControl>;
}

/** @param props - Number of months and interaction state. @returns Month grids with one trigger per visible date. */
export function Days({ months, locked }: { months: number; locked: boolean }) {
  const api = useDatePickerContext();
  return <DatePicker.View view="day" className="qk-calendar__view">
    <Navigation locked={locked} />
    <div className="qk-calendar__months">
      {Array.from({ length: months }, (_, offset) => {
        const month = api.getOffset({ months: offset });
        const title = month.visibleRangeText.start;
        return <div key={offset} className="qk-calendar__month">
          {months > 1 && <p className="qk-calendar__month-label">{title}</p>}
          <DatePicker.Table aria-label={title} className="qk-calendar__table">
            <DatePicker.TableHead><DatePicker.TableRow>
              {api.weekDays.map(day => <DatePicker.TableHeader key={day.long} abbr={day.long}
                className="qk-calendar__weekday">{day.narrow}</DatePicker.TableHeader>)}
            </DatePicker.TableRow></DatePicker.TableHead>
            <DatePicker.TableBody>
              {month.weeks.map((week, row) => <DatePicker.TableRow key={row}>
                {week.map(day => <DatePicker.TableCell key={day.toString()} value={day} visibleRange={month.visibleRange} className="qk-calendar__cell">
                  {(months === 1 || day.month === month.visibleRange.start.month) &&
                    <DatePicker.TableCellTrigger className="qk-calendar__day qk-calendar__button">{day.day}</DatePicker.TableCellTrigger>}
                </DatePicker.TableCell>)}
              </DatePicker.TableRow>)}
            </DatePicker.TableBody>
          </DatePicker.Table>
        </div>;
      })}
    </div>
  </DatePicker.View>;
}

/** @param props - Month or year selection. @returns A three-column period grid. */
export function Periods({ view, locked }: { view: "month" | "year"; locked: boolean }) {
  const api = useDatePickerContext();
  const rows = view === "month" ? api.getMonthsGrid({ columns: 3, format: "short" }) : api.getYearsGrid({ columns: 3 });
  return <DatePicker.View view={view} className="qk-calendar__view">
    <Navigation locked={locked} />
    <DatePicker.Table aria-label={api.visibleRangeText.start} className="qk-calendar__table qk-calendar__periods">
      <DatePicker.TableBody>
        {rows.map((row, index) => <DatePicker.TableRow key={index}>
          {row.map(cell => <DatePicker.TableCell key={cell.value} value={cell.value} columns={3} className="qk-calendar__cell">
            <DatePicker.TableCellTrigger className="qk-calendar__period qk-calendar__button">{cell.label}</DatePicker.TableCellTrigger>
          </DatePicker.TableCell>)}
        </DatePicker.TableRow>)}
      </DatePicker.TableBody>
    </DatePicker.Table>
  </DatePicker.View>;
}
