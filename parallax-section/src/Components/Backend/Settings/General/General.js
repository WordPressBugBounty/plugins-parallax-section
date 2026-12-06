import { __, sprintf } from "@wordpress/i18n";
import {
  Notice,
  PanelBody,
  RangeControl,
  ToggleControl,
  ExternalLink,
  __experimentalUnitControl as UnitControl,
} from "@wordpress/components";
import {
  pxUnit,
  emUnit,
  vhUnit,
} from "../../../../../../bpl-tools/utils/options";
import { SpaceControl } from "../../../../../../bpl-tools/Components/Deprecated";
import {Label} from "../../../../../../bpl-tools/Components";
import { savedProTheme } from "../../../../utils/theme";

const General = ({ attributes, setAttributes }) => {
  const {
    minHeight,
    padding,
    speed,
    smooth,
    selectedTheme = "default",
  } = attributes;
  const proTheme = savedProTheme(selectedTheme);
  const proUrl = window.psbEditor?.proUrl || "https://bplugins.com/products/parallax-section/pricing/";

  return (
    <>
      <PanelBody
        className="bPlPanelBody"
        title={__("Layout Settings", "parallax-section")}
        initialOpen={true}
      >
        {/* A block saved with a theme from Parallax Section Pro shows as the
            Default parallax here. Its saved theme is kept (see utils/theme.js). */}
        {proTheme && (
          <Notice status="info" isDismissible={false} className="mb10">
            {sprintf(
              /* translators: %s: theme name, e.g. "Blur Effect" */
              __("This section was saved with the %s theme, which comes with Parallax Section Pro, a separate plugin. It is shown here with the Default parallax effect.", "parallax-section"),
              proTheme
            )}{" "}
            <ExternalLink href={proUrl}>{__("About Parallax Section Pro", "parallax-section")}</ExternalLink>
          </Notice>
        )}

        <ToggleControl
          className="mt20"
          label={__("Smooth motion", "parallax-section")}
          help={__("Effects ease toward the scroll position instead of jumping.", "parallax-section")}
          checked={false !== smooth}
          onChange={(val) => setAttributes({ smooth: val })}
        />

          <>
            <UnitControl
              className="mt20"
              label={__("Min Height:", "parallax-section")}
              labelPosition="left"
              value={minHeight}
              onChange={(val) => setAttributes({ minHeight: val })}
              units={[pxUnit(700), emUnit(45), vhUnit(100)]}
              isResetValueOnUnitChange={true}
            />

            <SpaceControl
              className="mt20"
              label={__("Padding:", "parallax-section")}
              value={padding}
              onChange={(val) => setAttributes({ padding: val })}
              defaults={{ vertical: "20px", horizontal: "30px" }}
            />
          </>
      </PanelBody>


      <PanelBody
        className="bPlPanelBody"
        title={__("Options", "parallax-section")}
        initialOpen={false}
      >
        <Label className="mb5">{__("Speed:", "parallax-section")}</Label>
        <RangeControl
          value={speed}
          onChange={(val) => setAttributes({ speed: val })}
          min={-1}
          max={1}
          step={0.01}
        />
        <small>{__("0 will not perform parallax", "parallax-section")}</small>
      </PanelBody>

    </>
  );
};

export default General;
