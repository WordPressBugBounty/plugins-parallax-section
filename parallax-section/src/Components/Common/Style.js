import { getSpaceCSS } from '../../../../bpl-tools/utils/getCSS';
import { getBackgroundCSS } from '../../../../bpl-tools/utils/getCSS';
import { shownTheme } from '../../utils/theme';
import { withBgUrl } from '../../utils/defaultBackground';
import { cssVal, cssObj } from '../../utils/css';

// CSS for the Default parallax theme (the free plugin's theme). A block saved
// with a Pro theme is drawn as Default too (see utils/theme.js).
const Style = ({ attributes, id }) => {
	const { selectedTheme } = attributes;
	// Every value that goes into the CSS is cleaned (utils/css.js), like render.php.
	const verticalAlign = cssVal(attributes.verticalAlign);
	const textAlign = cssVal(attributes.textAlign);
	const minHeight = cssVal(attributes.minHeight);
	const padding = cssObj(attributes.padding);
	const background = cssObj(withBgUrl(attributes.background));

	const mainSl = `#${id}`;

	const isDefault = 'default' === shownTheme(selectedTheme);

	return (
    <style
      dangerouslySetInnerHTML={{
        __html: `

		${isDefault ? `${mainSl}{ position: relative; overflow: hidden; }` : ''}

		${mainSl}{
			min-height: ${minHeight};
		}

		${mainSl} .psbParallaxSection{
			justify-content: ${verticalAlign};
			text-align: ${textAlign};
			min-height: ${minHeight};
			padding: ${getSpaceCSS(padding)};
		}

		${mainSl} .psbParallaxImg{
			${getBackgroundCSS(background)}
		}

		`.replace(/\s+/g, " "),
      }}
    />
  );
}

export default Style;
