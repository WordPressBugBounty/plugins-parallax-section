import Style from '../Common/Style';
import FrontShortCode from '../Common/FrontShortCode/FrontShortCode';
import DefultParallax from "../Common/Themes/DefultParallax";
import Settings from './Settings/Settings';
import { useBlockProps } from "@wordpress/block-editor";
import { useEffect, useRef } from 'react';
import { withSelect } from "@wordpress/data";
import { tabController } from '../../../../bpl-tools/utils/functions';
import { parallaxInit } from '../../utils/functions';
import { isSmooth, smoothScroll } from '../../utils/smoothScroll';
import { shownTheme } from '../../utils/theme';
import { MotionNote } from '../../utils/MotionNote';

const Edit = props => {
	const {attributes, setAttributes, isSelected, device} = props;
	const { speed, selectedTheme = "default" } = attributes;
	const blockProps = useBlockProps();

	// The free plugin shows the Default theme. A block saved with a Pro theme
	// keeps that saved value (see utils/theme.js) but is drawn as Default.
	const theme = shownTheme(selectedTheme);

	useEffect(() => tabController(), [isSelected]);

	const parallaxImgEl = useRef(null);
	// Default theme: live parallax in the editor canvas. Listen on the block's
	// own document (the editor iframe), not the admin page, and clean up so a
	// speed change doesn't stack listeners.
	useEffect(() => {
		const el = parallaxImgEl?.current;
		if (!el) return undefined;
		return smoothScroll(el, (y) => parallaxInit(el, el.parentElement, y), { smooth: isSmooth(attributes) });
	}, [parallaxImgEl?.current, speed, theme, attributes.smooth]);

	return (
		<>
			<Settings {...{ attributes, setAttributes, device }} />

			<FrontShortCode />

			<div {...blockProps}>
				<MotionNote isSelected={isSelected} />

				<Style attributes={{ ...attributes, selectedTheme: theme }} id={blockProps.id} />

				<DefultParallax speed={speed} parallaxImgEl={parallaxImgEl} />
			</div >
		</>
	);
};
export default withSelect((select) => {
	const { getDeviceType } = select('core/editor');
	return {
		device: getDeviceType()?.toLowerCase(),
	};
})(Edit);
