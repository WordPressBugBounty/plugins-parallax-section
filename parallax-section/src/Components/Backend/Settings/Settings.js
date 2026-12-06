import { __ } from "@wordpress/i18n";
import {
  InspectorControls,
  BlockControls,
  AlignmentToolbar,
} from "@wordpress/block-editor";
import { TabPanel } from "@wordpress/components";
import { tabController } from "../../../../../bpl-tools/utils/functions";
import {
  verticalBottomIcon,
  verticalCenterIcon,
  verticalTopIcon,
} from "../../../utils/icons";
import Style from "./Style/Style";
import General from "./General/General";
import { generalStyleTabs } from "../../../utils/options";

const Settings = ({ attributes, setAttributes, device }) => {
  const { verticalAlign, textAlign } = attributes;
  const props = { attributes, setAttributes, device };

  return (
    <>
      <InspectorControls>
        <TabPanel
          className="bPlTabPanel "
          activeClass="activeTab"
          tabs={generalStyleTabs}
          onSelect={tabController}
        >
          {(tab) => (
            <>
              {"general" === tab.name && <General {...props} />}

              {"style" === tab.name && <Style {...props} />}
            </>
          )}
        </TabPanel>
      </InspectorControls>

      <BlockControls>
        <AlignmentToolbar
          value={verticalAlign}
          onChange={(val) => setAttributes({ verticalAlign: val })}
          describedBy={__("Vertical Alignment", "parallax-section")}
          alignmentControls={[
            {
              title: __("Content in top", "parallax-section"),
              align: "flex-start",
              icon: verticalTopIcon,
            },
            {
              title: __("Content in center", "parallax-section"),
              align: "center",
              icon: verticalCenterIcon,
            },
            {
              title: __("Content in bottom", "parallax-section"),
              align: "flex-end",
              icon: verticalBottomIcon,
            },
          ]}
        />
        <AlignmentToolbar
          value={textAlign}
          onChange={(val) => setAttributes({ textAlign: val })}
        />
      </BlockControls>
    </>
  );
};
export default Settings;
