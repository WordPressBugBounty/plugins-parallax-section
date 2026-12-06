import { __ } from "@wordpress/i18n";
import { PanelBody } from "@wordpress/components";
import { Background } from "../../../../../../bpl-tools/Components";
import { withBgUrl, withoutBgUrl } from "../../../../utils/defaultBackground";

const Style = ({ attributes, setAttributes }) => {
  const { background } = attributes;

  return (
    <PanelBody
      className="bPlPanelBody"
      title={__("Parallax Style", "parallax-section")}
      initialOpen={true}
    >
      <Background
        label={__("Background", "parallax-section")}
        value={withBgUrl(background)}
        onChange={(val) => setAttributes({ background: withoutBgUrl(val) })}
        defaults={{ type: "image" }}
      />
    </PanelBody>
  );
};

export default Style;
